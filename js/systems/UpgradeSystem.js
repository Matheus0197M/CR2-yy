export default class UpgradeSystem {
  constructor(scene) {
    this.scene = scene;
    this.isMenuOpen = false;
    this.menuContainer = null;
    this.menuHitZones = [];
    this.selectionLocked = false;

    if (!scene) {
      console.error("UpgradeSystem criado sem scene.");
    }

    this.upgrades = [
      {
        id: "damage_up_1",
        name: "Dano +20%",
        desc: "Aumenta o dano causado.",
        apply: (player) => player.stats.multiply("damage", 1.2),
      },
      {
        id: "damage_up_2",
        name: "Dano +35%",
        desc: "Aumenta bastante o dano causado.",
        apply: (player) => player.stats.multiply("damage", 1.35),
      },
      {
        id: "attack_speed",
        name: "Atk Speed +15%",
        desc: "Ataca mais rapido.",
        apply: (player) => player.stats.multiply("attackSpeed", 1.15),
      },
      {
        id: "max_hp_1",
        name: "Vida Maxima +20%",
        desc: "Aumenta a vida maxima.",
        apply: (player) => {
          const oldMaxHP = player.maxHP;

          player.stats.multiply("maxHP", 1.2);
          player.syncStats?.();

          const gainedMaxHP = Math.max(0, player.maxHP - oldMaxHP);
          player.currentHP = Math.min(player.maxHP, player.currentHP + gainedMaxHP);
        },
      },
      {
        id: "regen_hp",
        name: "Regeneracao",
        desc: "Recupera 2 HP por segundo.",
        apply: (player) => {
          if (player.regenEvent) return;

          player.regenEvent = player.scene.time.addEvent({
            delay: 1000,
            loop: true,
            callback: () => {
              player.heal?.(2);
            },
          });
        },
      },
      {
        id: "move_speed",
        name: "Velocidade +15%",
        desc: "Move mais rapido.",
        apply: (player) => player.stats.multiply("moveSpeedMultiplier", 1.15),
      },
      {
        id: "pickup_range",
        name: "Pickup +50%",
        desc: "Coleta XP de mais longe.",
        apply: (player) => player.stats.multiply("pickupRadius", 1.5),
      },
      {
        id: "crit_chance",
        name: "Critico +10%",
        desc: "Aumenta a chance de critico.",
        apply: (player) => player.stats.addFlat("critChance", 0.1),
      },
      {
        id: "crit_damage",
        name: "Dano Critico +50%",
        desc: "Aumenta o dano critico.",
        apply: (player) => player.stats.addFlat("critDamage", 0.5),
      },
      {
        id: "projectile_speed",
        name: "Projeteis +20%",
        desc: "Projeteis ficam mais rapidos.",
        apply: (player) => player.stats.multiply("projectileSpeed", 1.2),
      },
      {
        id: "projectile_pierce",
        name: "Perfuracao +1",
        desc: "Projeteis atravessam mais inimigos.",
        apply: (player) => player.stats.addFlat("pierce", 1),
      },
      {
        id: "armor",
        name: "Armadura +2",
        desc: "Reduz dano recebido.",
        apply: (player) => player.stats.addFlat("armor", 2),
      },
      {
        id: "shield",
        name: "Escudo +50",
        desc: "Absorve dano recebido.",
        apply: (player) => {
          player.refillShield?.(50);

          const circle = player.scene.add.circle(player.x, player.y, 40, 0x4da6ff, 0.3);
          player.scene.tweens.add({
            targets: circle,
            scale: 1.5,
            alpha: 0,
            duration: 400,
            onComplete: () => circle.destroy()
          });
        },
      },
      {
        id: "knockback",
        name: "Knockback +40%",
        desc: "Empurra inimigos com mais forca.",
        apply: (player) => player.stats.multiply("knockback", 1.4),
      },
      {
        id: "aoe",
        name: "Area +25%",
        desc: "Aumenta alcance e area.",
        apply: (player) => {
          if (player.classKey === "coveiro") {
            player.stats.multiply("scytheRange", 1.22);
            return;
          }

          if (player.classKey === "alquimista") {
            player.stats.multiply("potionArea", 1.25);
            return;
          }

          player.stats.multiply("aoe", 1.25);
        },
      },
      {
        id: "cooldown_global",
        name: "Cooldown -10%",
        desc: "Recarga mais rapida.",
        apply: (player) => player.stats.multiply("globalCD", 0.9),
      },
      {
        id: "xp_gain",
        name: "XP +20%",
        desc: "Recebe mais experiencia.",
        apply: (player) => player.stats.multiply("xpGain", 1.2),
      },
      {
        id: "lifesteal",
        name: "Lifesteal 3%",
        desc: "Recupera vida ao causar dano.",
        apply: (player) => player.stats.addFlat("lifesteal", 0.03),
      },
      {
        id: "double_hit",
        name: "Golpe Duplo",
        desc: "Chance de atacar duas vezes.",
        apply: (player) => player.stats.addFlat("doubleHit", 0.1),
      },
      {
        id: "alquimista_potion_duration",
        name: "Pocao Persistente",
        desc: "Pocoes ficam mais tempo no chao.",
        classKey: "alquimista",
        apply: (player) => player.stats.multiply("potionDuration", 1.25),
      },
      {
        id: "coveiro_scythe_duration",
        name: "Foice Persistente",
        desc: "Foices giram por mais tempo antes de voltar.",
        classKey: "coveiro",
        apply: (player) => player.stats.addFlat("scytheDuration", 450),
      },
      {
        id: "coveiro_scythe_count",
        name: "Foice Extra",
        desc: "Lanca mais uma foice giratoria por ataque.",
        classKey: "coveiro",
        apply: (player) => player.stats.addFlat("scytheCount", 1),
      },
    ];
  }

  openUpgradeMenu() {
    if (this.isMenuOpen) return;
    this.isMenuOpen = true;
    this.selectionLocked = false;
    this.menuHitZones.forEach((zone) => zone?.destroy?.());
    this.menuHitZones = [];

    const player = this.scene.player;
    if (!player) return;

    player.lockInput();

    if (this.scene?.cameras?.main) {
      this.scene.cameras.main.flash(300, 255, 255, 255);
    }

    this.scene.physics.pause();
    if (this.scene.weaponLoopEvent) this.scene.weaponLoopEvent.paused = true;

    const cam = this.scene.cameras.main;
    const cx = cam.width / 2;
    const cy = cam.height / 2;

    this.menuContainer = this.scene.add.container(0, 0).setDepth(9999).setScrollFactor(0);

    const bg = this.scene.add
      .rectangle(cx, cy, cam.width, cam.height, 0x000000, 0.75)
      .setOrigin(0.5)
      .setScrollFactor(0);

    this.menuContainer.add(bg);

    const title = this.scene.add.text(cx, cy - 180, "Escolha um Upgrade", {
      fontSize: "40px",
      color: "#ffffff",
      fontStyle: "bold",
      stroke: "#000",
      strokeThickness: 8
    }).setOrigin(0.5);

    this.menuContainer.add(title);

    const options = Phaser.Utils.Array.Shuffle(this.getAvailableUpgrades(player)).slice(0, 3);
    const startX = cx - 280;

    options.forEach((upg, i) => {
      const meta = this.getUpgradeVisualMeta(upg.id, player);
      const display = this.getUpgradeDisplay(upg, player);
      const card = this.scene.add
        .rectangle(startX + 280 * i, cy + 20, 240, 160, 0x121923)
        .setStrokeStyle(4, meta.color)
        .setOrigin(0.5);

      card.setScale(0);

      const glyphBg = this.scene.add
        .circle(card.x, card.y - 48, 24, meta.color, 0.22)
        .setStrokeStyle(2, meta.accent, 0.85);

      const glyph = this.scene.add.text(card.x, card.y - 48, meta.glyph, {
        fontSize: "14px",
        color: "#ffffff",
        fontStyle: "bold",
        stroke: "#000000",
        strokeThickness: 3,
      }).setOrigin(0.5);

      const name = this.scene.add.text(card.x, card.y - 12, display.name, {
        fontSize: "20px",
        color: meta.hex,
        fontStyle: "bold",
        stroke: "#000000",
        strokeThickness: 4,
      }).setOrigin(0.5);

      const desc = this.scene.add.text(card.x, card.y + 36, display.desc, {
        fontSize: "16px",
        color: "#ffffff",
        wordWrap: { width: 200 },
        align: "center"
      }).setOrigin(0.5);

      const cardElements = [card, glyphBg, glyph, name, desc];
      cardElements.forEach((element) => element.setScale(0));

      const hitZone = this.scene.add
        .rectangle(card.x, card.y, 252, 172, 0xffffff, 0.001)
        .setOrigin(0.5)
        .setDepth(10001)
        .setScrollFactor(0)
        .setInteractive({ useHandCursor: true });

      this.scene.tweens.add({
        targets: cardElements,
        scaleX: 1,
        scaleY: 1,
        ease: "Back.Out",
        duration: 400,
        delay: i * 120,
      });

      hitZone.on("pointerover", () => {
        if (this.selectionLocked) return;
        card.setFillStyle(0x182536);
        this.scene.tweens.add({
          targets: cardElements,
          scaleX: 1.05,
          scaleY: 1.05,
          duration: 120,
          ease: "Sine.Out",
        });
      });

      hitZone.on("pointerout", () => {
        if (this.selectionLocked) return;
        card.setFillStyle(0x121923);
        this.scene.tweens.add({
          targets: cardElements,
          scaleX: 1,
          scaleY: 1,
          duration: 120,
          ease: "Sine.Out",
        });
      });

      hitZone.on("pointerdown", () => this.playSelectionAndApply(upg, cardElements, meta));

      this.menuContainer.add(card);
      this.menuContainer.add(glyphBg);
      this.menuContainer.add(glyph);
      this.menuContainer.add(name);
      this.menuContainer.add(desc);
      this.menuHitZones.push(hitZone);
    });
  }

  playSelectionAndApply(upgrade, elements, meta) {
    if (this.selectionLocked) return;
    this.selectionLocked = true;

    const cam = this.scene.cameras.main;
    const cx = cam.width / 2;
    const cy = cam.height / 2;

    const flash = this.scene.add
      .circle(cx, cy, 64, meta.color, 0.22)
      .setStrokeStyle(4, meta.accent, 0.9)
      .setDepth(10000)
      .setScrollFactor(0);

    this.menuContainer?.add(flash);

    this.scene.tweens.add({
      targets: flash,
      scaleX: 8,
      scaleY: 8,
      alpha: 0,
      duration: 260,
      ease: "Cubic.Out",
    });

    this.scene.tweens.add({
      targets: elements,
      scaleX: 1.14,
      scaleY: 1.14,
      duration: 120,
      yoyo: true,
      ease: "Back.Out",
    });

    this.scene.time.delayedCall(170, () => this.applyUpgrade(upgrade));
  }

  getAvailableUpgrades(player) {
    const isBastiao = player?.classKey === "bastiao" || player?.classConfig?.weaponKey === "pilarCombustao";

    return this.upgrades.filter((upgrade) => {
      if (isBastiao && (upgrade.id === "projectile_speed" || upgrade.id === "projectile_pierce")) {
        return false;
      }

      if (!upgrade.classKey) return true;
      return upgrade.classKey === player?.classKey;
    });
  }

  getUpgradeDisplay(upgrade, player) {
    if (player?.classKey === "alquimista" && upgrade.id === "aoe") {
      return {
        ...upgrade,
        name: "Área da poção Maior +25%",
        desc: "Aumenta a area da pocao no chao.",
      };
    }

    if (player?.classKey === "coveiro" && upgrade.id === "aoe") {
      return {
        ...upgrade,
        name: "Alcance da Foice +22%",
        desc: "Foices perseguem inimigos mais longe.",
      };
    }

    if (player?.classKey === "bastiao" && upgrade.id === "aoe") {
      return {
        ...upgrade,
        name: "Aura Maior +25%",
        desc: "Aumenta o alcance da aura de calor.",
      };
    }

    return upgrade;
  }

  applyUpgrade(upgrade) {
    const player = this.scene.player;
    if (!player) return;

    try {
      upgrade.apply(player);
      this.syncPlayerAfterUpgrade(player);
      player.upgradeVisualEffects?.applyUpgrade?.(upgrade.id, upgrade.name);
      console.log("UPGRADE:", upgrade.id, player.stats.stats);
    } catch (e) {
      console.error("Upgrade error:", e);
      return;
    }

    if (this.scene?.createFloatingText) {
      this.scene.createFloatingText(
        player.x,
        player.y - 50,
        `+${upgrade.name}`,
        this.getUpgradeColor(upgrade.id)
      );
    }

    this.closeMenu();
  }

  syncPlayerAfterUpgrade(player) {
    player.syncStats?.();

    const baseDelay = this.scene.baseWeaponLoopDelay || 1200;
    const attackSpeed = Math.max(0.1, player.getStat?.("attackSpeed", 1) ?? 1);
    const globalCD = Math.max(0.1, player.getStat?.("globalCD", 1) ?? 1);

    if (this.scene.weaponLoopEvent) {
      this.scene.weaponLoopEvent.delay = Math.max(50, baseDelay * globalCD / attackSpeed);
    }

    player.scene?.updateHealthBar?.();
    player.scene?.updateXpBar?.();
  }

  closeMenu() {
    const player = this.scene.player;

    if (this.menuContainer) this.menuContainer.destroy();
    this.menuHitZones.forEach((zone) => zone?.destroy?.());
    this.menuHitZones = [];

    this.isMenuOpen = false;
    this.selectionLocked = false;

    this.scene.physics.resume();
    if (this.scene.weaponLoopEvent) this.scene.weaponLoopEvent.paused = false;

    player?.unlockInput?.();
  }

  getUpgradeColor(id) {
    if (id.includes("alquimista")) return "#33ff99";
    if (id.includes("coveiro")) return "#b366ff";
    if (id.includes("damage")) return "#ff4d4d";
    if (id.includes("crit")) return "#ffd700";
    if (id.includes("armor") || id.includes("shield")) return "#4da6ff";
    if (id.includes("speed")) return "#00ffcc";
    if (id.includes("xp")) return "#a64dff";
    if (id.includes("lifesteal")) return "#ff66cc";

    return "#ffffff";
  }

  getUpgradeVisualMeta(id, player = null) {
    if (player?.classKey === "alquimista" && id === "aoe") return this.makeUpgradeMeta(0x33ff99, 0xffff66, "POT");
    if (player?.classKey === "coveiro" && id === "aoe") return this.makeUpgradeMeta(0xb366ff, 0xffffff, "RNG");
    if (id.includes("alquimista_potion_duration")) return this.makeUpgradeMeta(0x33ff99, 0xffff66, "DUR");
    if (id.includes("coveiro_scythe_duration")) return this.makeUpgradeMeta(0x9b5cff, 0xe8d6ff, "DUR");
    if (id.includes("coveiro_scythe_count")) return this.makeUpgradeMeta(0xbd7dff, 0xffffff, "+F");
    if (id.includes("damage")) return this.makeUpgradeMeta(0xff4d4d, 0xffcc66, "DMG");
    if (id.includes("crit")) return this.makeUpgradeMeta(0xffd447, 0xffffff, "CRT");
    if (id.includes("armor")) return this.makeUpgradeMeta(0x8fd2ff, 0xffffff, "ARM");
    if (id.includes("shield")) return this.makeUpgradeMeta(0x4da6ff, 0xe6f5ff, "SHD");
    if (id.includes("attack_speed")) return this.makeUpgradeMeta(0x00ffcc, 0xffffff, "ATK");
    if (id.includes("move_speed")) return this.makeUpgradeMeta(0x66ffe8, 0xffffff, "MOV");
    if (id.includes("speed")) return this.makeUpgradeMeta(0x9be7ff, 0xffffff, "SPD");
    if (id.includes("pickup")) return this.makeUpgradeMeta(0x44ccff, 0xffffff, "MAG");
    if (id.includes("projectile")) return this.makeUpgradeMeta(0x9be7ff, 0xffffff, "PRJ");
    if (id.includes("pierce")) return this.makeUpgradeMeta(0xbd7dff, 0xffffff, "PIR");
    if (id.includes("aoe")) return this.makeUpgradeMeta(0xff9f33, 0xfff0aa, "AOE");
    if (id.includes("cooldown")) return this.makeUpgradeMeta(0x66aaff, 0xffffff, "CD");
    if (id.includes("xp")) return this.makeUpgradeMeta(0xb366ff, 0xffffff, "XP");
    if (id.includes("lifesteal")) return this.makeUpgradeMeta(0xff5da8, 0xffffff, "LIF");
    if (id.includes("double")) return this.makeUpgradeMeta(0xf8f0b0, 0xffcc44, "x2");
    if (id.includes("regen") || id.includes("hp")) return this.makeUpgradeMeta(0x44ff77, 0xffffff, "HP");

    return this.makeUpgradeMeta(0x00eaff, 0xffffff, "UP");
  }

  makeUpgradeMeta(color, accent, glyph) {
    return {
      color,
      accent,
      glyph,
      hex: `#${color.toString(16).padStart(6, "0")}`,
    };
  }
}
