import StatsPlayer from "./StatsPlayer.js";
import DamagePlayer from "./DamagePlayer.js";
import UpgradeVisualEffects from "./UpgradeVisualEffects.js";
import { PLAYER_CLASSES } from "./PlayerClass.js";

export default class Player extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, classKey, textureOverride = null) {

    const classConfig = PLAYER_CLASSES[classKey];

    if (!classConfig) {
      return;
    }

    const preferredTexture = textureOverride || classConfig.texture;
    const initialFrame = classConfig.frame ?? 0;
    const hasTextureFrame = (key, frame = initialFrame) => {
      try {
        return scene.textures.exists(key) && !!scene.textures.getFrame(key, frame);
      } catch (error) {
        return false;
      }
    };

    const textureKey = hasTextureFrame(preferredTexture)
      ? preferredTexture
      : hasTextureFrame(classConfig.texture)
      ? classConfig.texture
      : "player";
    const textureFrame = hasTextureFrame(textureKey) ? initialFrame : undefined;

    super(scene, x, y, textureKey, textureFrame);

    scene.add.existing(this);
    scene.physics.add.existing(this);

    if (classKey === "alquimista" && textureKey !== "player") {
      this.setSize(classConfig.hitboxWidth ?? 58, classConfig.hitboxHeight ?? 100);
      this.setOffset(classConfig.hitboxOffsetX ?? 67, classConfig.hitboxOffsetY ?? 114);
      this.setScale(classConfig.spriteScale ?? 0.62);
    } else if (classKey === "alquimista") {
      this.setSize(58, 110);
      this.setOffset(34, 118);
      this.setScale(0.55);
    } else if (classKey === "coveiro") {
      this.setSize(classConfig.hitboxWidth ?? 58, classConfig.hitboxHeight ?? 88);
      this.setOffset(classConfig.hitboxOffsetX ?? 115, classConfig.hitboxOffsetY ?? 250);
      this.setScale(classConfig.spriteScale ?? 0.24);
    } else if (classKey === "bastiao") {
      this.setOrigin(0.5);
      this.setSize(classConfig.hitboxWidth ?? 58, classConfig.hitboxHeight ?? 78);
      this.setOffset(classConfig.hitboxOffsetX ?? 35, classConfig.hitboxOffsetY ?? 48);
      this.setScale(classConfig.spriteScale ?? 0.72);
    } else {
      this.setSize(80, 120);
      this.setOffset(88, 100);
      this.setScale(0.5, 0.75);
    }

    this.animState = "idle";
    this.lastAnim = "";
    this.actionAnimUntil = 0;

    this.classKey = classKey;
    this.classConfig = classConfig;
    this.isFallbackTexture = textureKey === "player";
    this.skinTextureKey = textureOverride && textureKey === textureOverride && textureKey !== classConfig.texture
      ? textureKey
      : null;
    this.animConfig = this.resolveAnimationConfig();
    this.animPrefix = `${this.classKey}-${this.texture.key}`;
    this.missingAnimWarnings = new Set();

    // SISTEMAS DE STAT E DANO
    this.stats = new StatsPlayer(this, classConfig.stats);
    this.damageSystem = new DamagePlayer(this, this.stats);
    this.upgradeVisualEffects = new UpgradeVisualEffects(this);

    // SISTEMA DE VELOCIDADE
    this.speedBase = 200;
    this.speedModifiers = {};
    this.speed = this.speedBase;

    // STATUS BASE
    this.level = 1;
    this.xp = 0;
    this.xpToNext = 100;

    this.maxHP = this.getStat("maxHP", 100);
    this.currentHP = this.maxHP;

    this.baseDamage = 5;

    this.syncStats();

    // INPUTS
    this.keys = scene.input.keyboard.addKeys({
      up: "W",
      left: "A",
      down: "S",
      right: "D",
      dash: "SHIFT",
    });

    this.dashing = false;
    this.dashCooldown = false;

    this.setCollideWorldBounds(true);
    this.facing = "down";

    this.canAttack = true;
    this.inputLocked = false;

    this.createAnimations();
  }

  // SISTEMA PRINCIPAL

  getStat(key, fallback = 0) {
    if (typeof this.stats?.get === "function") {
      return this.stats.get(key, fallback);
    }

    return this.stats?.[key] ?? fallback;
  }

  syncStats() {
    this.maxHP = this.getStat("maxHP", this.maxHP || 100);
    this.currentHP = Phaser.Math.Clamp(this.currentHP ?? this.maxHP, 0, this.maxHP);

    this.speed = this.stats?.movementSpeed ?? this.speedBase;
    this.magnetRadius = this.getStat("pickupRadius", 1) * 100;
    this.xpGain = this.getStat("xpGain", 1);

    this.attackSpeed = this.getStat("attackSpeed", 1);
    this.globalCD = this.getStat("globalCD", 1);
    this.projectileSpeed = this.getStat("projectileSpeed", 1);
    this.pierce = this.getStat("pierce", 0);
    this.aoe = this.getStat("aoe", 1);
    this.knockbackBonus = this.getStat("knockback", 1);
    this.dotDamageBonus = 1 + this.getStat("dotDamageBonus", 0);
    this.debuffDurationMultiplier = this.getStat("debuffDurationMultiplier", 1);
    this.slowRadiusBonus = this.getStat("slowRadiusBonus", 0);
    this.auraRange = this.getStat("auraRange", 110);
  }

  addSpeedModifier(name, mult) {
    this.speedModifiers[name] = mult;
    this.recalculateSpeed();
  }

  removeSpeedModifier(name) {
    delete this.speedModifiers[name];
    this.recalculateSpeed();
  }

  recalculateSpeed() {
    let finalMult = 1;

    for (const key in this.speedModifiers) {
      finalMult *= this.speedModifiers[key];
    }

    this.speed = this.speedBase * finalMult;
  }

  setCanAttack(value) {
    this.canAttack = value;

    // trava dash também quando carregando a bomba
    if (!value) {
      this.dashing = false;
      this.dashCooldown = true;
    } else {
      // libera novamente após final da bomba
      this.dashCooldown = false;
    }
  }

  lockInput() {
    this.inputLocked = true;
    this.setVelocity(0, 0);
  }

  unlockInput() {
    this.inputLocked = false;
  }

  // MOVIMENTO DO PLAYER
  update() {
    this.upgradeVisualEffects?.update?.();

    if (this.inputLocked) {
      this.setVelocity(0, 0);
      return;
    }

    this.handleMovement();
    this.handleDash();

    const speed = this.speed;

    let vy = 0;
    let vx = 0;
  }

  handleMovement() {

    const { up, down, left, right } = this.keys;

    let vx = 0;
    let vy = 0;

    if (up.isDown) vy = -1;
    else if (down.isDown) vy = 1;

    if (left.isDown) vx = -1;
    else if (right.isDown) vx = 1;

    const joystick = this.scene.joystick;
    if (joystick?.active) {
      vx = joystick.vx;
      vy = joystick.vy;
    }

    const tempSpeedBoost = this.tempSpeedBoost || 1;
    const speed = (this.dashing ? this.speed * 3 : this.speed) * tempSpeedBoost;

    const vec = new Phaser.Math.Vector2(vx, vy).normalize();
    this.setVelocity(vec.x * speed, vec.y * speed);

    if (vx !== 0 || vy !== 0) {
      this.facing = this.getFacingDirection(vx, vy);
    }

    this.updateAnimations(vx, vy);

  }

  getFacingDirection(vx, vy) {
    if (Math.abs(vx) > Math.abs(vy)) return vx > 0 ? "right" : "left";
    return vy > 0 ? "down" : "up";
  }

  // SISTEMA DE DASH
  handleDash() {
    if (!this.canAttack) return;

    const joystick = this.scene.joystick;
    const dashPressed = this.keys.dash.isDown || joystick?.dashPressed;
    if (joystick?.dashPressed) joystick.consumeDash();

    if (dashPressed && !this.dashing && !this.dashCooldown) {
      this.dashing = true;
      this.dashCooldown = true;

      this.scene.time.delayedCall(150, () => {
        this.dashing = false;
      });

      this.scene.time.delayedCall(600, () => {
        this.dashCooldown = false;
      });
    }
  }

  // SISTEMA DE XP / LEVEL
  gainXP(amount) {
    const multiplier = this.xpGain ?? 1;
    const final = Math.floor(amount * multiplier);
    this.xp += final;

    this.scene?.updateXpBar?.();

    while (this.xp >= this.xpToNext) {
      this.levelUp();
    }

    return final;
  }

  levelUp() {
    this.level++;
    this.xp -= this.xpToNext;
    this.xpToNext = Math.floor(this.xpToNext * 1.25);

    this.stats.addFlat("maxHP", 10);
    this.baseDamage += 1;
    this.syncStats();
    this.currentHP = this.maxHP;

    this.scene?.updateHealthBar?.();
    this.scene?.updateXpBar?.();

    if (this.scene?.upgradeSystem?.openUpgradeMenu)
      this.scene.upgradeSystem.openUpgradeMenu();
  }

  // SISTEMA DE DANO
  takeDamage(amount) {
    this.damageSystem.takeDamage(amount);
  }

  heal(amount) {
    this.damageSystem.heal(amount);
  }

  refillShield(amount) {
    this.damageSystem.addShield(amount);
  }

  createAnimations() {
    const anims = this.scene.anims;
    const animConfig = this.animConfig;

    for (const key in animConfig) {
      const config = animConfig[key];
      const animKey = `${this.animPrefix}-${key}`;

      if (anims.exists(animKey)) continue;
      if (!this.hasAnimationFrames(config)) continue;

      anims.create({
        key: animKey,
        frames: this.getAnimationFrames(config),
        frameRate: config.frameRate || 8,
        repeat: config.repeat ?? -1
      });
    }
  }

  hasTextureFrame(frame) {
    try {
      return !!this.scene.textures.getFrame(this.texture.key, frame);
    } catch (error) {
      return false;
    }
  }

  hasTextureFrames(start, end) {
    for (let frame = start; frame <= end; frame++) {
      if (!this.hasTextureFrame(frame)) return false;
    }

    return true;
  }

  hasAnimationFrames(config) {
    if (Array.isArray(config.frames)) {
      return config.frames.every((frame) => this.hasTextureFrame(frame));
    }

    return this.hasTextureFrames(config.start, config.end);
  }

  getAnimationFrames(config) {
    if (Array.isArray(config.frames)) {
      return config.frames.map((frame) => ({
        key: this.texture.key,
        frame,
      }));
    }

    return this.scene.anims.generateFrameNumbers(this.texture.key, {
      start: config.start,
      end: config.end
    });
  }

  updateAnimations(vx, vy) {
    if ((this.classKey === "coveiro" || this.classKey === "alquimista" || this.classKey === "bastiao") && vx !== 0) {
      this.setFlipX(vx < 0);
    }

    if (this.actionAnimUntil && this.scene.time.now < this.actionAnimUntil) {
      return;
    }

    if (this.actionAnimUntil && this.scene.time.now >= this.actionAnimUntil) {
      this.actionAnimUntil = 0;
      this.lastAnim = "";
    }

    let state = "idle";

    if (vx !== 0 || vy !== 0) {
      state = "walk";
    }

    const stateConfig = this.animConfig?.[state];
    if (!stateConfig) return;

    if (this.animState !== state) {
      this.animState = state;
    }

    const animKey = `${this.animPrefix}-${this.animState}`;

    if (!this.scene.anims.exists(animKey)) {
      if (!this.missingAnimWarnings.has(animKey)) {
        this.missingAnimWarnings.add(animKey);
        console.warn("Animacao nao existe ou textura sem frames:", animKey);
      }

      if (this.hasTextureFrame(stateConfig.start)) {
        this.setFrame(stateConfig.start);
      }
      return;
    }

    if (this.lastAnim !== animKey) {
      this.play(animKey, true);
      this.lastAnim = animKey;
    }

    // Idles animados continuam rodando; idles estaticos ficam no primeiro frame.
    const idleConfig = this.animConfig.idle;
    if (vx === 0 && vy === 0 && state === "idle" && idleConfig.start === idleConfig.end) {
      this.stop();
      this.setFrame(idleConfig.start);
    }
  }

  resolveAnimationConfig() {
    if (this.isFallbackTexture) return {};

    return this.classConfig.animations ?? {};
  }

  playThrowAnimation(target = null) {
    const animKey = `${this.animPrefix}-throw`;
    const throwConfig = this.animConfig.throw;
    if (!throwConfig || !this.scene.anims.exists(animKey)) return false;

    if (target && typeof target.x === "number") {
      this.setFlipX(target.x < this.x);
    }

    const frameCount = Array.isArray(throwConfig.frames)
      ? throwConfig.frames.length
      : Math.max(1, throwConfig.end - throwConfig.start + 1);
    const duration = Math.ceil((frameCount / (throwConfig.frameRate || 8)) * 1000);

    this.actionAnimUntil = this.scene.time.now + duration;
    this.play(animKey, true);
    this.lastAnim = animKey;
    return true;
  }

  // MORTE DO PLAYER
  die(){
    this.setTint(0xf00);
    this.setVelocity(0,0);
    this.scene.playerDied();
  }

  destroy(fromScene) {
    this.upgradeVisualEffects?.destroy?.();
    this.upgradeVisualEffects = null;
    super.destroy(fromScene);
  }
}
