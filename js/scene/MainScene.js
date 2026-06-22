import Player from "../entities/Player/player.js";
import Enemy from "../entities/Enemy/enemy.js";
import XPOrb from "../entities/XPOrb.js";
import UpgradeSystem from "../systems/UpgradeSystem.js";
import BattlePassSystem from "../systems/BattlePassSystem.js";
import CoinSystem from "../systems/CoinSystem.js";
import ShopSystem from "../systems/ShopSystem.js";
import ClassSystem from "../systems/ClassSystems.js";
import PassiveSystem from "../systems/PassiveSystem/PassiveSystem.js";
import WeaponSystem from "../systems/WeaponSystem.js";
import SpawnDirector from "../Director/SpawnDirector.js";
import { PLAYER_CLASSES } from "../entities/Player/PlayerClass.js";
import EnemyBullet from "../entities/Enemy/EnemyBullet.js";
import VirtualJoystick from "../VirtualJoystick.js?v=pwa-v1";
import { ensureGeneratedTextures, preloadRunAssets } from "../systems/GameAssetLoader.js";
import {
  RANKING_MODES,
  normalizeRankingMode,
  saveBestRanking
} from "../systems/RankingService.js?v=pwa-v1";

const SELECTED_MODE_STORAGE_KEY = 'chaos_selected_game_mode';

export default class MainScene extends Phaser.Scene {
  constructor() {
    // chave da scene (consistente com o que você usa ao start)
    super({ key: "MainScene" });
  }

  preload() {
    ensureGeneratedTextures(this);
    preloadRunAssets(this);
  }

  init(data) {
    this.selectedClassKey = data?.selectedClassKey ?? null;
    this.selectedGameMode = normalizeRankingMode(
      data?.selectedGameMode ??
      data?.gameMode ??
      localStorage.getItem(SELECTED_MODE_STORAGE_KEY) ??
      RANKING_MODES.FINITE
    );
    this.gameMode = this.selectedGameMode;
    this.isInfiniteMode = this.gameMode === RANKING_MODES.INFINITE;
    console.log("Selected class key:", this.selectedClassKey);
    console.log("Selected game mode:", this.gameMode);
  }

  createWorldBounds() {
    const wallThickness = 64;

    this.walls = this.physics.add.staticGroup();

    const top = this.add.rectangle(0, 0, this.worldWidth, wallThickness)
      .setOrigin(0)
      .setVisible(false);
    const bottom = this.add.rectangle(0, this.worldHeight - wallThickness, this.worldWidth, wallThickness)
      .setOrigin(0)
      .setVisible(false);
    const left = this.add.rectangle(0, 0, wallThickness, this.worldHeight)
      .setOrigin(0)
      .setVisible(false);
    const right = this.add.rectangle(this.worldWidth - wallThickness, 0, wallThickness, this.worldHeight)
      .setOrigin(0)
      .setVisible(false);

    [top, bottom, left, right].forEach(wall => {
      this.physics.add.existing(wall, true);
      this.walls.add(wall);
    });
  }

  resetRunState() {
    this.score = 0;
    this.rankingSaved = false;
    this.rankingSavePromise = null;
    this.runEnded = false;
    this.isGameStarted = false;
    this.gameMode = this.selectedGameMode || RANKING_MODES.FINITE;
    this.isInfiniteMode = this.gameMode === RANKING_MODES.INFINITE;

    this.player = null;
    this.weaponSystem = null;
    this.passiveSystem = null;
    this.shopSystem = null;
    this.activeRunInventoryItems = [];
    this.joystick = null;
    this.weaponLoopEvent = null;
    this.auraDamageEvent = null;
    this.escPauseHandler = null;
    this.spacePassiveHandler = null;
    this.enemyKilledHandler = null;
    this.returnToMenuTimeout = null;
    this.returningToMenu = false;
    this.enemyIndicatorGraphics = null;
    this._lastBackgroundWidth = 0;
    this._lastBackgroundHeight = 0;
    this._lastHealthWidth = null;
    this._lastHealthText = "";
    this._lastXpWidth = null;
    this._lastLevelText = "";
    this._lastTimerText = "";
    this._lastCoinTextAt = 0;
    this._lastXpTextAt = 0;
  }

  shutdownRun() {
    try { this.time.timeScale = 1; } catch (error) { }
    try { this.physics?.resume?.(); } catch (error) { }
    this.isGameStarted = false;

    if (this.returnToMenuTimeout) {
      try { globalThis.clearTimeout(this.returnToMenuTimeout); } catch (error) { }
      this.returnToMenuTimeout = null;
    }

    try { this.weaponLoopEvent?.remove?.(false); } catch (error) { }
    this.weaponLoopEvent = null;

    try { this.auraDamageEvent?.remove?.(false); } catch (error) { }
    this.auraDamageEvent = null;

    try { this.passiveSystem?.destroy?.(); } catch (error) {
      console.warn("Falha ao limpar passiva:", error);
    }
    this.passiveSystem = null;
    this.weaponSystem = null;

    try { this.enemyIndicatorGraphics?.destroy?.(); } catch (error) { }
    this.enemyIndicatorGraphics = null;

    try { this.joystick?.destroy?.(); } catch (error) { }
    this.joystick = null;

    try { this.enemiesInAura?.clear?.(); } catch (error) { }

    if (this.input?.keyboard) {
      if (this.escPauseHandler) {
        try { this.input.keyboard.off("keydown-ESC", this.escPauseHandler); } catch (error) { }
      }

      if (this.spacePassiveHandler) {
        try { this.input.keyboard.off("keydown-SPACE", this.spacePassiveHandler); } catch (error) { }
      }
    }

    if (this.enemyKilledHandler) {
      try { this.events.off("enemyKilled", this.enemyKilledHandler); } catch (error) { }
    }

    this.escPauseHandler = null;
    this.spacePassiveHandler = null;
    this.enemyKilledHandler = null;
    this.player = null;
  }

  restartRun(data = {}) {
    const selectedClassKey = data.selectedClassKey ?? this.selectedClassKey;
    const selectedGameMode = data.selectedGameMode ?? this.selectedGameMode ?? this.gameMode;

    this.returningToMenu = false;
    this.time.timeScale = 1;
    this.physics?.resume?.();
    this.scene.stop("PauseMenu");
    this.scene.resume("MainScene");
    this.scene.restart({ selectedClassKey, selectedGameMode });
  }

  returnToMenu() {
    if (this.returningToMenu) return;
    this.returningToMenu = true;

    if (this.returnToMenuTimeout) {
      globalThis.clearTimeout(this.returnToMenuTimeout);
      this.returnToMenuTimeout = null;
    }

    this.time.timeScale = 1;
    this.physics?.resume?.();
    this.shutdownRun();
    this.scene.stop("PauseMenu");
    this.scene.start("MenuScene");
  }

  requestPause() {
    if (this.runEnded || !this.isGameStarted) return;
    if (this.scene.isPaused('MainScene')) return;

    this.pauseGame();
    this.scene.launch('PauseMenu');
  }

  triggerPassiveAction() {
    if (!this.passiveSystem || !this.player || this.runEnded) return false;

    const name = (this.player.classKey || this.player.currentClass || this.player.className || "")
      .toString()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z]/g, "");

    let actionUsed = false;
    if (name.includes("alquimista")) {
      actionUsed = this.passiveSystem.activatePassiva?.() ?? true;
    } else if (name.includes("coveiro")) {
      actionUsed = this.passiveSystem.active?.activateAscension?.() ?? false;
    } else if (name.includes("bastiao")) {
      actionUsed = this.passiveSystem.active?.activateSuper?.() ?? false;
    }

    if (actionUsed) {
      this.battlePassSystem?.notify("skillUsed", {});
    }

    this.joystick?.consumeSkill?.();
    return actionUsed;
  }


  create() {
    this.shutdownRun();
    this.resetRunState();
    this.events.once("shutdown", this.shutdownRun, this);
    this.time.timeScale = 1;

    // Tecla ESC do menu de pausa
    this.escPauseHandler = () => {
      this.requestPause();
    };
    this.input.keyboard.on('keydown-ESC', this.escPauseHandler);

    // Mundo
    this.worldWidth = 15000;
    this.worldHeight = 15000;
    this.physics.world.setBounds(0, 0, this.worldWidth, this.worldHeight);
    this.cameras.main.setBounds(0, 0, this.worldWidth, this.worldHeight);

    // Fundo repetido no viewport. Evita renderizar um tileSprite gigante de 15000x15000.
    this.background = this.add.tileSprite(0, 0, this.scale.width, this.scale.height, 'map')
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(-1);

    this.createWorldBounds();
    this.isMobileHud = this.scale.width < 820 || this.scale.height < 480;
    this.hudBarX = this.isMobileHud ? 72 : 150;
    this.hudBarWidth = this.isMobileHud ? 150 : 200;
    this.hudTextX = this.hudBarX + this.hudBarWidth + 10;
    this.hudFontSize = this.isMobileHud ? 12 : 14;

    // Grupos
    this.enemies = this.physics.add.group();
    this.xpOrbs = this.physics.add.group({
      classType: XPOrb
    });
    this.enemiesInAura = new Set();

    // Sistemas (sem player)
    this.upgradeSystem = new UpgradeSystem(this);
    this.classSystem = new ClassSystem(this);
    this.battlePassSystem = new BattlePassSystem(this);
    this.coinSystem = new CoinSystem(this);
    this.shopSystem = new ShopSystem(this);
    this.weaponSystem = null;
    this.passiveSystem = null;
    this.joystick = new VirtualJoystick({
      onSkill: () => this.triggerPassiveAction(),
      onPause: () => this.requestPause()
    });

    // Spawn Director
    this.SpawnDirector = new SpawnDirector(this);

    // ===== UI =====
    this.passiveBarBg = this.add.rectangle(this.hudBarX, 70, this.hudBarWidth, 10, 0x222222)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(1000);

    this.passiveBar = this.add.rectangle(this.hudBarX, 70, 0, 10, 0x00ff88)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(1001);

    this.passiveText = this.add.text(this.hudTextX, 65, "Passiva: 0%", {
      fontSize: `${this.hudFontSize}px`,
      fill: "#00ffcc"
    })
      .setScrollFactor(0)
      .setDepth(1001);

    // ===== TIMER =====
    this.matchDuration = 10 * 60 * 1000; // 10 minutos
    this.matchStartTime = this.time.now;

    this.timerText = null;

    if (!this.isInfiniteMode) {
      this.timerText = this.add.text(16, 16, "10:00", {
        fontSize: "18px",
        fill: "#ffffff",
        stroke: "#000",
        strokeThickness: 3
      })
        .setScrollFactor(0)
        .setDepth(1000);
    }

    this.scoreText = this.add.text(16, this.isInfiniteMode ? 16 : 42, "Pontos: 0", {
      fontSize: `${this.isMobileHud ? 15 : 18}px`,
      fill: "#00ffff",
      stroke: "#000",
      strokeThickness: 3
    })
      .setScrollFactor(0)
      .setDepth(1000);

    this.createHordeWarningHud();
    this.createEnemyIndicators();

    // ===== INPUT =====
    this.spaceKey = this.input.keyboard.addKey(
      Phaser.Input.Keyboard.KeyCodes.SPACE
    );

    this.spacePassiveHandler = () => {
      this.triggerPassiveAction();
    };
    this.input.keyboard.on("keydown-SPACE", this.spacePassiveHandler);

    // XP drop
    this.enemyKilledHandler = enemy => {
      if (!enemy) return;
      this.addScore(enemy.xpValue || 10);
      this.spawnXPOrb(enemy.x, enemy.y, enemy.xpValue);
      this.battlePassSystem?.notify("enemyKilled", { enemy });
      if (this.coinSystem?.addCoins(1)) {
        const now = this.time.now;
        if (!this._lastCoinTextAt || now - this._lastCoinTextAt >= 250) {
          this._lastCoinTextAt = now;
          this.createFloatingText(enemy.x, enemy.y - 10, "+1 Moeda", "#ffff66");
        }
      }
    };
    this.events.on("enemyKilled", this.enemyKilledHandler);

    this.enemyBullets = this.add.group();

    // Start
    if (!this.selectedClassKey) {
      console.error("Classe não definida, voltando ao menu");
      this.scene.start("MenuScene");
      return;
    }

    console.log("Aguardando inventario do jogador...");
    const startWhenInventoryIsReady = () => {
      if (!this.scene.isActive("MainScene")) return;
      console.log("Chamando startGame...");
      this.startGame(this.selectedClassKey);
    };

    this.shopSystem.ready
      ?.then(startWhenInventoryIsReady)
      .catch((error) => {
        console.warn("Inventario remoto indisponivel, usando cache local:", error?.message || error);
        startWhenInventoryIsReady();
      });

  }


  startGame(classKey) {
    if (this.isGameStarted) return;
    this.isGameStarted = true;

    // resolve configuração da classe
    const classConfig = PLAYER_CLASSES[classKey];

    if (!classConfig) {
      console.error("Classe inválida:", classKey);
      return;
    }

    const equippedSkin = this.shopSystem?.getEquippedSkin?.(classKey) ?? null;

    // ===== PLAYER =====
    this.player = new Player(
      this,
      this.worldWidth / 2,
      this.worldHeight / 2,
      classKey,
      equippedSkin?.texture
    );

    if (!this.player) {
      console.error("Falha ao criar o Player");
      return;
    }

    this.player.setCollideWorldBounds?.(true);
    this.physics.add.collider(this.player, this.walls);

    this.cameras.main.startFollow(this.player, true, 1, 1);
    this.weaponSystem = new WeaponSystem(this, this.player);
    this.passiveSystem = new PassiveSystem(this, this.player);

    // ===== ANIMAÇÃO DA FOICE GIRANDO =====
    if (!this.anims.exists("foiceGirandoAnim")) {
      this.anims.create({
        key: "foiceGirandoAnim",
        frames: this.anims.generateFrameNumbers("foiceGirando", { start: 0, end: 39 }),
        frameRate: 32,
        repeat: -1
      });
    }

    if (classConfig.weaponKey) {
      this.weaponSystem.useWeapon(classConfig.weaponKey);
    }

    this.passiveSystem.activateClassAbilities?.(classKey);

    // ===== ARMA INICIAL =====
    if (classConfig.weaponKey) {
      this.baseWeaponLoopDelay = 1200;
      this.weaponLoopEvent = this.time.addEvent({
        delay: this.baseWeaponLoopDelay,
        loop: true,
        callback: () => {
          this.weaponSystem.useWeapon(classConfig.weaponKey);
        },
      });
    }

    // ===== MODIFICADORES DE CLASSE =====
    if (classConfig.moveSpeed) {
      this.player.speed *= 1 + classConfig.moveSpeed;
    }

    if (classConfig.damageMultiplier) {
      this.player.baseDamage *= classConfig.damageMultiplier;
    }

    this.activeRunInventoryItems = this.shopSystem?.consumeActiveRunItems?.() ?? [];
    this.applyInventoryRunItems(this.activeRunInventoryItems);

    // ===== HUD =====
    this.healthBarBG = this.add
      .rectangle(this.hudBarX, 20, this.hudBarWidth, this.isMobileHud ? 16 : 20, 0x333333)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(1000);

    this.healthBar = this.add
      .rectangle(this.hudBarX, 20, this.hudBarWidth, this.isMobileHud ? 16 : 20, 0xff0000)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(1001);

    this.healthText = this.add
      .text(this.hudBarX + this.hudBarWidth / 2, this.isMobileHud ? 28 : 30, "", {
        fontSize: `${this.hudFontSize}px`,
        fill: "#ffffff",
        fontStyle: "bold",
        stroke: "#000",
        strokeThickness: 3
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(1002);

    this.xpBarBG = this.add
      .rectangle(this.hudBarX, 50, this.hudBarWidth, 10, 0x222222)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(1000);

    this.xpBar = this.add
      .rectangle(this.hudBarX, 50, 0, 10, 0x6a00ff)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(1001);

    this.levelText = this.add
      .text(this.hudTextX, this.isMobileHud ? 35 : 22, `Lv ${this.player.level}`, {
        fontSize: `${this.isMobileHud ? 13 : 16}px`,
        fill: "#ffffff",
      })
      .setScrollFactor(0)
      .setDepth(1001);

    this.pauseMenu = this.add
      .text(20, 67, this.isMobileHud ? "" : "ESC - Pausar", {
        fontSize: "14px",
        fontFamily: "sans-serif",
        fill: "#ffffff",
      })
      .setScrollFactor(0)
      .setDepth(1000);

    this.updateHealthBar();
    this.updateXpBar();

    // ===== COLISÕES =====
    this.physics.add.overlap(
      this.player,
      this.xpOrbs,
      this.handleXPCollect,
      null,
      this
    );

    this.physics.add.overlap(
      this.player,
      this.enemies,
      this.handlePlayerHit,
      null,
      this
    );

    // ===== AURA =====
    if (this.player.aura) {
      this.physics.add.overlap(
        this.player.aura,
        this.enemies,
        (aura, enemy) => {
          this.enemiesInAura.add(enemy);
        }
      );
    }

    // ===== LOOP DE DANO DA AURA =====
    this.auraDamageEvent = this.time.addEvent({
      delay: this.player.damageInterval || 200,
      callback: this.processAuraDamage,
      callbackScope: this,
      loop: true,
    });

    // garante física ativa
    this.physics.resume();
  }

  applyInventoryRunItems(items = []) {
    if (!this.player || !items.length) return;

    items.forEach((item) => {
      if (item.effect === "xpBoost") {
        this.player.stats?.multiply?.("xpGain", 1.5);
      } else if (item.effect === "bonusHp") {
        this.player.stats?.addFlat?.("maxHP", 30);
      } else if (item.effect === "damageBoost") {
        this.player.tempDamageBoost = (this.player.tempDamageBoost || 1) * 1.2;
      }
    });

    this.player.syncStats?.();
    this.player.currentHP = this.player.maxHP;
  }


  update(time, delta) {
    if (!this.isGameStarted || !this.player) return;
    if (this.runEnded) return;

    if (this.background) {
      if (
        this._lastBackgroundWidth !== this.scale.width ||
        this._lastBackgroundHeight !== this.scale.height
      ) {
        this._lastBackgroundWidth = this.scale.width;
        this._lastBackgroundHeight = this.scale.height;
        this.background.setSize(this.scale.width, this.scale.height);
      }

      this.background.tilePositionX = this.cameras.main.scrollX;
      this.background.tilePositionY = this.cameras.main.scrollY;
    }

    // Player
    this.player.update?.();

    // Spawn
    this.SpawnDirector?.update(time, delta);

    // Enemies
    this.enemies.children.iterate(enemy => {
      enemy?.update?.(time, delta);
    });

    this.updateEnemyIndicators();

    // XP Orbs
    this.xpOrbs.children.iterate(orb => {
      orb?.update?.(this.player);
    });

    // HUD
    this.updateHealthBar();
    this.updateXpBar();

    const elapsed = time - this.matchStartTime;

    if (this.isInfiniteMode) {
      return;
    }

    if (!this.timerText) return;

    const remaining = Math.max(0, this.matchDuration - elapsed);

    const minutes = Math.floor(remaining / 60000);
    const seconds = Math.floor((remaining % 60000) / 1000);

    const nextTimerText = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
    if (this._lastTimerText !== nextTimerText) {
      this._lastTimerText = nextTimerText;
      this.timerText.setText(nextTimerText);
    }

    if (remaining <= 0) {
      this.handleRunEnd("Tempo esgotado!");
    }
  }

  addScore(points) {
    this.score += Math.max(0, Math.floor(points || 0));
    this.scoreText?.setText(`Pontos: ${this.score}`);
  }

  getClosestEnemy(maxRange = Infinity) {
    if (!this.enemies || !this.player) return null;

    let closest = null;
    let minDist = maxRange;

    const px = this.player.x;
    const py = this.player.y;

    this.enemies.children.iterate(enemy => {
      if (!enemy || !enemy.active || enemy.isDead) return;

      const d = Phaser.Math.Distance.Between(px, py, enemy.x, enemy.y);
      if (d < minDist) {
        minDist = d;
        closest = enemy;
      }
    });

    return closest;
  }


  // resto das funções (copie as suas originais, mantive apenas assinaturas)
  processAuraDamage() {
    this.enemiesInAura.forEach(enemy => {
      if (enemy && enemy.active) {
        if (this.player.damageSystem?.dealDamageToEnemy) {
          this.player.damageSystem.dealDamageToEnemy(enemy, this.player.baseDamage || 10);
        } else if (typeof enemy.takeDamage === "function") {
          enemy.takeDamage(this.player.baseDamage || 10);
        } else if (enemy.currentHP !== undefined) {
          enemy.currentHP -= (this.player.baseDamage || 10);
        }
      }
    });

    this.enemiesInAura.clear();
  }

  handleXPCollect(playerSprite, orb) {
    if (!orb || orb.collected) return;

    orb.collected = true;

    const xpValue = orb.value || 10;
    let gainedXP = xpValue;

    if (this.player.gainXP) {
      gainedXP = this.player.gainXP(xpValue);
    }

    const now = this.time.now;
    if (!this._lastXpTextAt || now - this._lastXpTextAt >= 120) {
      this._lastXpTextAt = now;
      this.showXPText(orb.x, orb.y, `+${gainedXP} XP`);
    }
    this.events.emit("pickupXP", orb);
    this.battlePassSystem?.notify("xpCollected", { amount: xpValue });

    if (typeof orb.collect === "function") {
      orb.collect(this.player);
    } else {
      orb.setVisible(false);
      if (orb.body) orb.body.enable = false;
      this.time.delayedCall(50, () => {
        try { orb.destroy(); } catch (e) { }
      });
    }
  }

  handlePlayerHit(player, enemy) {
    if (!player.lastHitTime || this.time.now - player.lastHitTime > 1000) {
      const contactDamage = Math.max(1, enemy?.damage ?? 10);

      if (typeof player.takeDamage === "function") {
        player.takeDamage(contactDamage);
      } else {
        player.currentHP -= contactDamage;
        this.updateHealthBar();
      }

      if (player.currentHP <= 0) {
        this.handlePlayerDeath();
        return;
      }

      player.setTint?.(0xff5555);
      this.time.delayedCall(150, () => player.clearTint?.());

      player.lastHitTime = this.time.now;
    }
  }

  playerDied() {
    this.handlePlayerDeath();
  }

  handlePlayerDeath() {
    if (this.runEnded) return;

    this.player.setTint?.(0x000000);
    this.handleRunEnd("GAME OVER", "#ff0000");
    return;

    this.physics.pause();

    this.player.setTint?.(0x000000);

    this.add.text(
      this.scale.width / 2,
      this.scale.height / 2,
      "💀 GAME OVER 💀",
      {
        fontSize: "48px",
        fill: "#ff0000",
        fontStyle: "bold",
        stroke: "#000",
        strokeThickness: 6
      }
    )
      .setOrigin(0.5)
      .setScrollFactor(0);

    this.time.delayedCall(3000, () => this.scene.start("MenuScene"));
  }

  async saveCurrentRanking() {
    if (this.rankingSaved) return true;
    if (this.rankingSavePromise) return this.rankingSavePromise;

    const survivedSeconds = this.matchStartTime ? (this.time.now - this.matchStartTime) / 1000 : 0;
    this.battlePassSystem?.notify("runEnded", { survivedSeconds });

    this.rankingSavePromise = (async () => {
      try {
        const saved = await saveBestRanking({
          pontuacao: this.score || 0,
          level: this.player?.level || 1,
          mode: this.gameMode
        });

        this.rankingSaved = saved;
        return saved;
      } catch (error) {
        console.warn("Erro ao salvar ranking:", error);
        return false;
      } finally {
        this.rankingSavePromise = null;
      }
    })();

    return this.rankingSavePromise;
  }

  handleRunEnd(message, color = "#00ffff") {
    if (this.runEnded) return;
    this.runEnded = true;
    this.isGameStarted = false;

    this.weaponLoopEvent?.remove?.(false);
    this.weaponLoopEvent = null;
    this.auraDamageEvent?.remove?.(false);
    this.auraDamageEvent = null;

    this.time.timeScale = 1;
    this.physics.pause();
    this.joystick?.setVisible?.(false);
    this.saveCurrentRanking();

    this.add.text(
      this.scale.width / 2,
      this.scale.height / 2,
      message,
      {
        fontSize: "48px",
        fill: color,
        fontStyle: "bold",
        stroke: "#000",
        strokeThickness: 6
      }
    )
      .setOrigin(0.5)
      .setScrollFactor(0);

    this.add.text(
      this.scale.width / 2,
      this.scale.height / 2 + 56,
      `Modo: ${this.getGameModeLabel()}  |  Pontos: ${this.score || 0}  |  Level: ${this.player?.level || 1}`,
      {
        fontSize: "22px",
        fill: "#ffffff",
        fontStyle: "bold",
        stroke: "#000",
        strokeThickness: 4,
        align: "center",
        wordWrap: { width: Math.max(260, this.scale.width - 40) }
      }
    )
      .setOrigin(0.5)
      .setScrollFactor(0);

    const menuButton = this.add.text(
      this.scale.width / 2,
      this.scale.height / 2 + 110,
      "VOLTAR AO MENU",
      {
        fontSize: "22px",
        fill: "#ffff00",
        fontStyle: "bold",
        stroke: "#000",
        strokeThickness: 4
      }
    )
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setInteractive({ useHandCursor: true });

    menuButton.on("pointerdown", () => {
      this.saveCurrentRanking();
      this.returnToMenu();
    });

    const finalCoins = Math.max(10, Math.floor((this.score || 0) / 40));
    if (this.coinSystem?.addCoins(finalCoins)) {
      this.createFloatingText(this.scale.width / 2, this.scale.height / 2 + 20, `+${finalCoins} Moedas de partida`, "#ffff66");
    }

    this.returnToMenuTimeout = globalThis.setTimeout(() => {
      this.saveCurrentRanking();
      this.returnToMenu();
    }, 3000);
  }

  spawnXPOrb(x, y, value) {
    const orb = new XPOrb(this, x, y, value);
    this.xpOrbs.add(orb);
  }

  getGameModeLabel() {
    return this.isInfiniteMode ? "Infinito" : "Finito";
  }

  updateHealthBar() {
    if (!this.player || !this.healthBar) return;

    const currentHP = Math.ceil(this.player.currentHP ?? 0);
    const maxHP = Math.ceil(this.player.maxHP || 100);
    const hpPercent = Phaser.Math.Clamp(
      currentHP / maxHP,
      0,
      1
    );

    const nextWidth = Math.round((this.hudBarWidth || 200) * hpPercent);
    const nextHealthText = `${currentHP} / ${maxHP}`;

    if (this._lastHealthWidth !== nextWidth) {
      this._lastHealthWidth = nextWidth;
      this.healthBar.width = nextWidth;
    }

    if (this.healthText && this._lastHealthText !== nextHealthText) {
      this._lastHealthText = nextHealthText;
      this.healthText.setText(nextHealthText);
    }
  }


  updateXpBar() {
    if (!this.player || !this.xpBar || !this.levelText) return;

    const xpPercent = Phaser.Math.Clamp(
      this.player.xp / this.player.xpToNext,
      0,
      1
    );

    const nextWidth = Math.round((this.hudBarWidth || 200) * xpPercent);
    const nextLevelText = `Lv ${this.player.level}`;

    if (this._lastXpWidth !== nextWidth) {
      this._lastXpWidth = nextWidth;
      this.xpBar.width = nextWidth;
    }

    if (this._lastLevelText !== nextLevelText) {
      this._lastLevelText = nextLevelText;
      this.levelText.setText(nextLevelText);
    }
  }


  showXPText(x, y, text) {
    const xpText = this.add.text(x, y - 10, text, {
      fontSize: "16px",
      fill: "#00ffff",
      fontStyle: "bold",
      stroke: "#000",
      strokeThickness: 3,
    }).setOrigin(0.5).setDepth(20);

    this.tweens.add({
      targets: xpText,
      y: y - 40,
      alpha: 0,
      duration: 1000,
      ease: "Cubic.easeOut",
      onComplete: () => xpText.destroy(),
    });
  }

  getHordeWarningWidth() {
    const availableWidth = Math.max(220, this.scale.width - 32);
    return Math.min(360, availableWidth);
  }

  createHordeWarningHud() {
    const warningWidth = this.getHordeWarningWidth();

    this.hordeWarningContainer = this.add
      .container(this.scale.width / 2, 112)
      .setScrollFactor(0)
      .setDepth(2000)
      .setAlpha(0)
      .setVisible(false);

    this.hordeWarningBg = this.add
      .rectangle(0, 0, warningWidth, 56, 0x210000, 0.88)
      .setStrokeStyle(2, 0xff4d00, 1);

    this.hordeText = this.add.text(0, -8, "NOVA HORDA!", {
      fontSize: "24px",
      fill: "#fff1d6",
      fontStyle: "bold",
      stroke: "#000",
      strokeThickness: 5,
      align: "center"
    }).setOrigin(0.5);

    this.hordeSubText = this.add.text(0, 17, "Inimigos chegando!", {
      fontSize: "12px",
      fill: "#ffb06a",
      fontStyle: "bold",
      stroke: "#000",
      strokeThickness: 3,
      align: "center"
    }).setOrigin(0.5);

    this.hordeWarningContainer.add([
      this.hordeWarningBg,
      this.hordeText,
      this.hordeSubText
    ]);

    this.scale.on("resize", this.positionHordeWarning, this);
    this.events.once("shutdown", () => {
      this.scale.off("resize", this.positionHordeWarning, this);
    });
  }

  createEnemyIndicators() {
    this.enemyIndicatorGraphics?.destroy?.();
    this.enemyIndicatorGraphics = this.add
      .graphics()
      .setScrollFactor(0)
      .setDepth(5000);
  }

  updateEnemyIndicators() {
    const graphics = this.enemyIndicatorGraphics;
    const cam = this.cameras?.main;
    const player = this.player;

    if (!graphics || !cam || !player || this.upgradeSystem?.isMenuOpen) {
      graphics?.clear?.();
      return;
    }

    graphics.clear();

    const edgePad = 34;
    const viewPad = 42;
    const view = cam.worldView;
    const indicators = [];

    this.enemies.children.iterate((enemy) => {
      if (!enemy?.active || enemy.isDead) return;
      if (Phaser.Geom.Rectangle.Contains(view, enemy.x, enemy.y)) return;

      const dx = enemy.x - player.x;
      const dy = enemy.y - player.y;
      const distance = Math.max(1, Math.hypot(dx, dy));
      const screenX = enemy.x - cam.scrollX;
      const screenY = enemy.y - cam.scrollY;

      const clamped = this.clampIndicatorToScreen(screenX, screenY, edgePad, viewPad);
      indicators.push({
        enemy,
        distance,
        x: clamped.x,
        y: clamped.y,
        angle: Math.atan2(dy, dx),
        priority: this.getEnemyIndicatorPriority(enemy),
      });
    });

    indicators
      .sort((a, b) => a.priority - b.priority || a.distance - b.distance)
      .slice(0, 8)
      .forEach((indicator, index) => this.drawEnemyIndicator(graphics, indicator, index));
  }

  getEnemyIndicatorPriority(enemy) {
    if (enemy.isBoss) return 0;
    if (enemy.variant === "wanderer") return 1;
    if (enemy.variant === "elite" || enemy.variant === "splitter") return 2;
    if (enemy.variant === "shooter" || enemy.variant === "tank") return 3;
    return 4;
  }

  clampIndicatorToScreen(screenX, screenY, edgePad, viewPad) {
    const width = this.scale.width;
    const height = this.scale.height;
    const cx = width / 2;
    const cy = height / 2;
    let dx = screenX - cx;
    let dy = screenY - cy;

    if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) {
      dx = 1;
    }

    const scaleX = dx > 0
      ? (width - edgePad - cx) / dx
      : (edgePad - cx) / dx;
    const scaleY = dy > 0
      ? (height - edgePad - cy) / dy
      : (edgePad - cy) / dy;
    const scale = Math.max(0, Math.min(scaleX, scaleY));

    return {
      x: Phaser.Math.Clamp(cx + dx * scale, edgePad, width - edgePad),
      y: Phaser.Math.Clamp(cy + dy * scale, edgePad + viewPad, height - edgePad),
    };
  }

  drawEnemyIndicator(graphics, indicator, index) {
    const enemy = indicator.enemy;
    const isBoss = enemy.isBoss;
    const isWanderer = enemy.variant === "wanderer";
    const isSpecial = isWanderer || enemy.variant === "elite" || enemy.variant === "splitter";
    const color = isBoss ? 0xff4f8d : isWanderer ? 0x33ff66 : isSpecial ? 0xffdf4d : 0xffffff;
    const alpha = isBoss ? 0.95 : isSpecial ? 0.82 : Math.max(0.48, 0.72 - index * 0.04);
    const size = isBoss ? 15 : isSpecial ? 12 : 10;
    const pulse = Math.sin(this.time.now / (isBoss ? 160 : 240)) * (isBoss ? 2 : 1);
    const x = indicator.x;
    const y = indicator.y;
    const angle = indicator.angle;

    const tipX = x + Math.cos(angle) * (size + pulse);
    const tipY = y + Math.sin(angle) * (size + pulse);
    const leftX = x + Math.cos(angle + 2.45) * size;
    const leftY = y + Math.sin(angle + 2.45) * size;
    const rightX = x + Math.cos(angle - 2.45) * size;
    const rightY = y + Math.sin(angle - 2.45) * size;

    graphics.fillStyle(0x000000, 0.55);
    graphics.fillCircle(x, y, size + 6);

    graphics.fillStyle(color, alpha);
    graphics.fillCircle(x, y, isBoss ? 5 : 3.5);

    graphics.fillStyle(color, alpha);
    graphics.fillTriangle(tipX, tipY, leftX, leftY, rightX, rightY);
    graphics.lineStyle(isBoss ? 2 : 1, 0x000000, 0.8);
    graphics.strokeTriangle(tipX, tipY, leftX, leftY, rightX, rightY);
    graphics.lineStyle(isBoss ? 2 : 1, 0xffffff, isBoss ? 0.8 : 0.45);
    graphics.strokeTriangle(tipX, tipY, leftX, leftY, rightX, rightY);

    if (isBoss) {
      graphics.lineStyle(2, color, 0.55);
      graphics.strokeCircle(x, y, 18 + pulse);
    }
  }

  positionHordeWarning() {
    if (!this.hordeWarningContainer) return;

    const warningWidth = this.getHordeWarningWidth();
    this.hordeWarningContainer.setPosition(this.scale.width / 2, 112);
    this.hordeWarningBg?.setSize(warningWidth, 56);
  }

  showHordeWarning(message = "NOVA HORDA!", detail = "Inimigos chegando!") {
    if (!this.hordeWarningContainer) this.createHordeWarningHud();
    if (!this.hordeWarningContainer) return;

    this.tweens.killTweensOf(this.hordeWarningContainer);
    this.positionHordeWarning();

    this.hordeText?.setText(message);
    this.hordeSubText?.setText(detail);

    this.hordeWarningContainer
      .setVisible(true)
      .setAlpha(1)
      .setScale(0.9);

    this.tweens.add({
      targets: this.hordeWarningContainer,
      scale: 1.08,
      duration: 240,
      yoyo: true,
      repeat: 2,
      ease: "Sine.easeInOut"
    });

    this.tweens.add({
      targets: this.hordeWarningContainer,
      alpha: 0,
      delay: 2400,
      duration: 500,
      ease: "Cubic.easeIn",
      onComplete: () => {
        this.hordeWarningContainer?.setVisible(false);
      }
    });

    this.cameras.main.shake(200, 0.005);
  }

  createFloatingText(x, y, text, color = '#ffffff') {
    const txt = this.add.text(x, y, text, {
      fontSize: "18px",
      color: color,
      fontStyle: "bold",
      stroke: "#000",
      strokeThickness: 4,
    }).setOrigin(0.5);

    this.tweens.add({
      targets: txt,
      y: y - 40,
      alpha: 0,
      duration: 800,
      ease: "Cubic.Out",
      onComplete: () => {
        txt.destroy()
      }
    });
  }

  resumeGame() {
    this.joystick?.setVisible?.(true);
    this.physics.resume();
    this.scene.resume();
    this.time.timeScale = 1;
  }

  pauseGame() {
    this.joystick?.setVisible?.(false);
    this.physics.pause();
    this.scene.pause();
    this.time.timeScale = 0;
  }
}
