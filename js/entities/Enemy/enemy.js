import EnemyBullet from "../Enemy/EnemyBullet.js";

const ENEMY_SPRITE_VISUAL_SCALE = 1.5;

const ENEMY_VARIANTS = {
  chaser: {
    name: "Cacador",
    texture: "enemy-chaser",
    aiType: "chaser",
    hp: 20,
    speed: 82,
    damage: 10,
    tint: 0xff3333,
    xp: 10,
    scale: 1,
    hitbox: 18
  },
  fast: {
    name: "Corredor",
    texture: "enemy-fast",
    aiType: "chaser",
    hp: 14,
    speed: 145,
    damage: 8,
    tint: 0x66f2ff,
    xp: 11,
    scale: 0.82,
    hitbox: 15
  },
  wanderer: {
    name: "Errante",
    texture: "enemy-wanderer",
    aiType: "wanderer",
    hp: 70,
    speed: 72,
    damage: 9,
    tint: 0x33ff66,
    xp: 13,
    scale: 1.05,
    hitbox: 19
  },
  shooter: {
    name: "Atirador",
    texture: "enemy-shooter",
    aiType: "shooter",
    hp: 62,
    speed: 50,
    damage: 10,
    tint: 0xff9900,
    xp: 16,
    scale: 1.08,
    hitbox: 19,
    shootCooldown: 1750,
    idealMin: 130,
    idealMax: 270
  },
  tank: {
    name: "Colosso",
    texture: "enemy-tank",
    aiType: "chaser",
    hp: 190,
    speed: 48,
    damage: 18,
    tint: 0x8d46ff,
    xp: 34,
    scale: 1.7,
    hitbox: 32,
    knockbackResist: 0.65
  },
  splitter: {
    name: "Fragmentador",
    texture: "enemy-splitter",
    aiType: "chaser",
    hp: 72,
    speed: 76,
    damage: 12,
    tint: 0x8dff4f,
    xp: 22,
    scale: 1.22,
    hitbox: 23,
    splitInto: "fast",
    splitCount: 2
  },
  elite: {
    name: "Elite",
    texture: "enemy-elite",
    aiType: "chaser",
    hp: 145,
    speed: 96,
    damage: 16,
    tint: 0xffdf4d,
    xp: 44,
    scale: 1.38,
    hitbox: 26,
    chargeEvery: [2600, 4300],
    chargeWindup: 220,
    chargeSpeed: 330,
    chargeDuration: 330,
    knockbackResist: 0.35
  },
  boss_titan: {
    name: "Titan do Caos",
    texture: "enemy-boss-titan",
    aiType: "chaser",
    boss: true,
    hp: 1050,
    speed: 58,
    damage: 30,
    tint: 0xc454ff,
    xp: 260,
    scale: 3.1,
    hitbox: 58,
    chargeEvery: [2700, 4300],
    chargeWindup: 340,
    chargeSpeed: 390,
    chargeDuration: 470,
    stompEvery: [4200, 6400],
    stompRadius: 150,
    knockbackResist: 0.9
  },
  boss_summoner: {
    name: "Arauto",
    texture: "enemy-boss-summoner",
    aiType: "shooter",
    boss: true,
    hp: 830,
    speed: 46,
    damage: 18,
    tint: 0x3fdcff,
    xp: 250,
    scale: 2.75,
    hitbox: 50,
    shootCooldown: 1250,
    bulletCount: 3,
    bulletSpread: 16,
    idealMin: 180,
    idealMax: 330,
    summonEvery: [3600, 5600],
    summonTypes: ["fast", "chaser", "shooter"],
    knockbackResist: 0.85
  },
  boss_vortex: {
    name: "Vortice",
    texture: "enemy-boss-vortex",
    aiType: "chaser",
    boss: true,
    hp: 930,
    speed: 68,
    damage: 23,
    tint: 0xff4f8d,
    xp: 270,
    scale: 2.9,
    hitbox: 54,
    radialEvery: [3200, 5100],
    radialBullets: 12,
    chargeEvery: [3600, 5600],
    chargeWindup: 260,
    chargeSpeed: 310,
    chargeDuration: 360,
    knockbackResist: 0.88
  }
};

const resolveVariant = (type) => {
  if (!type) return "chaser";
  if (ENEMY_VARIANTS[type]) return type;

  if (type.startsWith("boss_titan")) return "boss_titan";
  if (type.startsWith("boss_summoner")) return "boss_summoner";
  if (type.startsWith("boss_vortex")) return "boss_vortex";
  if (type.startsWith("shooter")) return "shooter";
  if (type.startsWith("wanderer")) return "wanderer";
  if (type.startsWith("tank")) return "tank";
  if (type.startsWith("fast")) return "fast";
  if (type.startsWith("splitter")) return "splitter";
  if (type.startsWith("elite")) return "elite";

  return "chaser";
};

const randomDelay = (range, fallback) => {
  if (!Array.isArray(range)) return fallback;
  return Phaser.Math.Between(range[0], range[1]);
};

const getProgressLevel = (scene) => {
  const elapsed = scene.SpawnDirector?.elapsedTime ?? 0;
  const horde = scene.SpawnDirector?.hordeNumber ?? 1;
  const sceneLevel = scene.level ?? scene.wave ?? 1;
  return Math.max(1, sceneLevel, horde, Math.floor(elapsed / 75) + 1);
};

export default class Enemy extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, type = "chaser") {
    const variant = resolveVariant(type);
    const config = ENEMY_VARIANTS[variant] ?? ENEMY_VARIANTS.chaser;
    const textureKey = scene.textures.exists(config.texture) ? config.texture : "enemy";

    super(scene, x, y, textureKey);

    this.scene = scene;
    this.rawType = type;
    this.variant = variant;
    this.config = config;
    this.aiType = this.config.aiType;
    this.displayName = this.config.name;
    this.isBoss = !!this.config.boss;
    this.usesSpriteSheet = textureKey !== "enemy";

    this.target = scene.player ?? null;
    this.isDead = false;
    this.isCharging = false;
    this.knockbackUntil = 0;

    const progressLevel = getProgressLevel(scene);
    const hpScale = this.isBoss
      ? 1 + progressLevel * 0.2
      : 1 + progressLevel * 0.18;
    const damageScale = this.isBoss
      ? 1 + progressLevel * 0.1
      : 1 + progressLevel * 0.12;
    const speedScale = 1 + Math.min(progressLevel * 0.018, this.isBoss ? 0.14 : 0.26);

    this.speed = Math.round(this.config.speed * speedScale);
    this.maxHP = Math.round(this.config.hp * hpScale);
    this.currentHP = this.maxHP;
    this.damage = Math.round(this.config.damage * damageScale);
    this.xpValue = Math.round(this.config.xp * hpScale);

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(this.isBoss ? 8 : 5);
    this.setScale((this.config.scale ?? 1) * (this.usesSpriteSheet ? ENEMY_SPRITE_VISUAL_SCALE : 1));
    this.applyTint();
    this.createAnimations();
    this.playMoveAnimation();

    this.body.setAllowGravity(false);
    this.body.setCollideWorldBounds(false);

    const hitbox = this.config.hitbox ?? Math.max(14, Math.round(18 * (this.config.scale ?? 1)));
    this.body.setSize(hitbox, hitbox);
    this.body.setOffset((this.width - hitbox) / 2, (this.height - hitbox) / 2);

    this.wanderTimer = 0;
    this.shootCooldown = this.config.shootCooldown ?? 1800;
    this.lastShotTime = 0;
    this.strafeTimer = 0;
    this.strafeDir = 1;

    this.nextChargeAt = this.config.chargeEvery
      ? scene.time.now + randomDelay(this.config.chargeEvery, 3500)
      : Infinity;
    this.nextStompAt = this.config.stompEvery
      ? scene.time.now + randomDelay(this.config.stompEvery, 5200)
      : Infinity;
    this.nextSummonAt = this.config.summonEvery
      ? scene.time.now + randomDelay(this.config.summonEvery, 4600)
      : Infinity;
    this.nextRadialAt = this.config.radialEvery
      ? scene.time.now + randomDelay(this.config.radialEvery, 4200)
      : Infinity;

    if (this.aiType === "wanderer") {
      const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
      this.setVelocity(
        Math.cos(angle) * this.speed * 0.6,
        Math.sin(angle) * this.speed * 0.6
      );
      this.wanderTimer = Phaser.Math.Between(400, 1200);
    }

    this.createBossHud();
  }

  update(time, delta) {
    this.updateBossHud();

    if (!this.active || this.isDead) {
      this.setVelocity(0, 0);
      return;
    }

    if (!this.target && this.scene.player) {
      this.target = this.scene.player;
    }

    if (!this.target || !this.target.active) {
      this.setVelocity(0, 0);
      return;
    }

    if (time < this.knockbackUntil || this.isCharging) return;

    this.updateSpecialAbilities(time);

    switch (this.aiType) {
      case "wanderer":
        this.updateWanderer(delta);
        break;
      case "shooter":
        this.updateShooter(time, this.target, delta);
        break;
      case "chaser":
      default:
        this.updateChaser(this.target);
        break;
    }

    this.updateSpriteDirection();
  }

  createAnimations() {
    if (!this.usesSpriteSheet) return;

    const textureKey = this.texture.key;
    const animKey = `${textureKey}-move`;

    if (this.scene.anims.exists(animKey)) return;

    this.scene.anims.create({
      key: animKey,
      frames: this.scene.anims.generateFrameNumbers(textureKey, { start: 0, end: 3 }),
      frameRate: this.isBoss ? 6 : 8,
      repeat: -1
    });
  }

  playMoveAnimation() {
    if (!this.usesSpriteSheet) return;

    const animKey = `${this.texture.key}-move`;
    if (this.scene.anims.exists(animKey)) {
      this.play(animKey, true);
    }
  }

  updateSpriteDirection() {
    if (!this.usesSpriteSheet || !this.body?.velocity) return;

    const vx = this.body.velocity.x;
    if (Math.abs(vx) > 5) {
      this.setFlipX(vx < 0);
    }
  }

  setTarget(target) {
    this.target = target;
  }

  updateChaser(target) {
    const dx = target.x - this.x;
    const dy = target.y - this.y;
    const distSq = dx * dx + dy * dy;

    if (distSq > 1) {
      const dist = Math.sqrt(distSq);
      this.setVelocity((dx / dist) * this.speed, (dy / dist) * this.speed);
    } else {
      this.setVelocity(0, 0);
    }
  }

  updateWanderer(delta) {
    this.wanderTimer -= delta;

    if (this.target) {
      const dx = this.target.x - this.x;
      const dy = this.target.y - this.y;
      const distSq = dx * dx + dy * dy;

      if (distSq < 120 * 120) {
        const dist = Math.sqrt(distSq);
        this.setVelocity(
          (dx / dist) * this.speed * 0.45,
          (dy / dist) * this.speed * 0.45
        );
        return;
      }
    }

    if (this.wanderTimer <= 0) {
      const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
      this.setVelocity(
        Math.cos(angle) * this.speed,
        Math.sin(angle) * this.speed
      );
      this.wanderTimer = Phaser.Math.Between(600, 1500);
    }
  }

  updateShooter(time, target, delta) {
    const dx = target.x - this.x;
    const dy = target.y - this.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const angle = Math.atan2(dy, dx);

    const idealMin = this.config.idealMin ?? 120;
    const idealMax = this.config.idealMax ?? 250;

    if (dist > idealMax) {
      this.setVelocity(Math.cos(angle) * this.speed, Math.sin(angle) * this.speed);
    } else if (dist < idealMin) {
      this.setVelocity(-Math.cos(angle) * this.speed, -Math.sin(angle) * this.speed);
    } else {
      this.strafeTimer -= delta;
      if (this.strafeTimer <= 0) {
        this.strafeDir = Phaser.Math.Between(0, 1) ? 1 : -1;
        this.strafeTimer = Phaser.Math.Between(400, 1000);
      }

      const perp = angle + Math.PI / 2 * this.strafeDir;
      this.setVelocity(
        Math.cos(perp) * this.speed * 0.6,
        Math.sin(perp) * this.speed * 0.6
      );

      if (time - this.lastShotTime >= this.shootCooldown) {
        this.lastShotTime = time;
        this.preShootWarning(target);
      }
    }
  }

  updateSpecialAbilities(time) {
    if (this.config.chargeEvery && time >= this.nextChargeAt) {
      this.startCharge();
      this.nextChargeAt = time + randomDelay(this.config.chargeEvery, 3600);
    }

    if (this.config.stompEvery && time >= this.nextStompAt) {
      this.stomp();
      this.nextStompAt = time + randomDelay(this.config.stompEvery, 5200);
    }

    if (this.config.summonEvery && time >= this.nextSummonAt) {
      this.summonMinions();
      this.nextSummonAt = time + randomDelay(this.config.summonEvery, 4600);
    }

    if (this.config.radialEvery && time >= this.nextRadialAt) {
      this.fireRadialBurst();
      this.nextRadialAt = time + randomDelay(this.config.radialEvery, 4200);
    }
  }

  startCharge() {
    if (!this.target?.active || this.isCharging) return;

    this.isCharging = true;
    this.setVelocity(0, 0);
    this.setTint(0xffffff);

    const targetX = this.target.x;
    const targetY = this.target.y;
    const angle = Phaser.Math.Angle.Between(this.x, this.y, targetX, targetY);
    const speed = this.config.chargeSpeed ?? 320;
    const windup = this.config.chargeWindup ?? 220;
    const duration = this.config.chargeDuration ?? 300;

    this.scene.time.delayedCall(windup, () => {
      if (!this.active || this.isDead) return;

      this.applyTint();
      this.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);

      this.scene.time.delayedCall(duration, () => {
        if (!this.active || this.isDead) return;
        this.isCharging = false;
        this.setVelocity(0, 0);
      });
    });
  }

  stomp() {
    if (!this.target?.active) return;

    const radius = this.config.stompRadius ?? 130;
    const wave = this.scene.add
      .circle(this.x, this.y, 24, this.config.tint, 0.28)
      .setDepth(6);

    this.scene.tweens.add({
      targets: wave,
      radius,
      alpha: 0,
      duration: 360,
      ease: "Cubic.Out",
      onComplete: () => wave.destroy()
    });

    const distance = Phaser.Math.Distance.Between(this.x, this.y, this.target.x, this.target.y);
    if (distance <= radius) {
      this.target.takeDamage?.(Math.round(this.damage * 0.75));
      if (this.target.body?.velocity) {
        const angle = Phaser.Math.Angle.Between(this.x, this.y, this.target.x, this.target.y);
        this.scene.physics.velocityFromRotation(angle, 280, this.target.body.velocity);
      }
    }
  }

  summonMinions() {
    if (!this.active || this.isDead) return;

    const director = this.scene.SpawnDirector;
    const count = Phaser.Math.Between(2, 4);
    const types = this.config.summonTypes ?? ["chaser", "fast"];

    for (let i = 0; i < count; i++) {
      const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const dist = Phaser.Math.Between(60, 125);
      const x = Phaser.Math.Clamp(this.x + Math.cos(angle) * dist, 32, this.scene.worldWidth - 32);
      const y = Phaser.Math.Clamp(this.y + Math.sin(angle) * dist, 32, this.scene.worldHeight - 32);
      const type = Phaser.Utils.Array.GetRandom(types);

      if (director?.spawnEnemy) {
        director.spawnEnemy(type, x, y, { countAsEvent: false });
      } else {
        const enemy = new Enemy(this.scene, x, y, type);
        enemy.setTarget(this.scene.player);
        this.scene.enemies.add(enemy);
      }
    }

    this.scene.showHordeWarning?.("INVOCACAO!", `${this.displayName} chamou reforcos`);
  }

  preShootWarning(target) {
    this.setTint(0xff3333);

    this.scene.time.delayedCall(120, () => {
      if (!this.active || this.isDead) return;
      this.applyTint();
      this.fireVolley(target);
    });
  }

  fireVolley(target) {
    if (!target?.active) return;

    const count = this.config.bulletCount ?? 1;
    const spread = this.config.bulletSpread ?? 8;
    const baseAngle = Phaser.Math.Angle.Between(this.x, this.y, target.x, target.y);
    const start = count <= 1 ? 0 : -spread * (count - 1) * 0.5;

    for (let i = 0; i < count; i++) {
      const degrees = start + spread * i + Phaser.Math.Between(-4, 4);
      this.fireBullet(baseAngle + Phaser.Math.DegToRad(degrees), this.damage);
    }
  }

  shootAt(target, errX = 0, errY = 0) {
    if (!target?.active) return;
    const angle = Phaser.Math.Angle.Between(
      this.x,
      this.y,
      target.x + errX,
      target.y + errY
    );
    this.fireBullet(angle, this.damage);
  }

  fireRadialBurst() {
    const total = this.config.radialBullets ?? 10;
    const offset = Phaser.Math.FloatBetween(0, Math.PI * 2);

    for (let i = 0; i < total; i++) {
      const angle = offset + (Math.PI * 2 * i) / total;
      this.fireBullet(angle, Math.round(this.damage * 0.7), {
        speed: 360,
        tint: this.config.tint,
        width: 12,
        height: 4
      });
    }
  }

  fireBullet(angle, damage, options = {}) {
    const target = this.scene.player;
    const lifespan = options.lifespan ?? 2200;
    const proj = new EnemyBullet(
      this.scene,
      this.x,
      this.y,
      angle,
      damage,
      { ...options, lifespan }
    );

    this.scene.enemyBullets?.add(proj);

    let overlap;
    let cleanupEvent;
    let cleaned = false;
    const cleanup = (destroyedObject = null) => {
      if (cleaned) return;
      cleaned = true;

      cleanupEvent?.remove?.(false);
      cleanupEvent = null;

      if (overlap?.world) {
        try { overlap.destroy(); } catch (error) { }
      }
      overlap = null;

      if (proj?.active && destroyedObject !== proj) proj.destroy();
    };

    proj.once?.("destroy", cleanup);

    if (target?.active) {
      overlap = this.scene.physics.add.overlap(proj, target, () => {
        if (!proj.active || !target?.active) return;
        target.takeDamage?.(proj.damage ?? damage);
        cleanup();
      });
    }

    cleanupEvent = this.scene.time.delayedCall(lifespan, cleanup);
  }

  applyTint() {
    if (this.usesSpriteSheet) {
      this.clearTint();
      return;
    }

    this.setTint(this.config.tint ?? 0xffffff);
  }

  takeDamage(amount, options = {}) {
    if (this.isDead) return;

    const { isCrit = false } = options;

    this.currentHP -= amount;
    this.flashDamage();
    this.updateBossHud();

    const now = this.scene.time?.now ?? 0;
    const shouldShowDamageText = isCrit || !this._lastDamageTextAt || now - this._lastDamageTextAt >= 120;

    if (this.scene.createFloatingText && shouldShowDamageText) {
      this._lastDamageTextAt = now;
      const color = isCrit ? "#ffd700" : "#ffffff";
      const size = isCrit ? "26px" : "18px";

      const txt = this.scene.add.text(this.x, this.y - 20, Math.floor(amount), {
        fontSize: size,
        color,
        fontStyle: "bold",
        stroke: "#000",
        strokeThickness: 5
      }).setOrigin(0.5);

      this.scene.tweens.add({
        targets: txt,
        y: this.y - 60,
        alpha: 0,
        scale: isCrit ? 1.4 : 1,
        duration: 600,
        ease: "Cubic.Out",
        onComplete: () => txt.destroy()
      });
    }

    if (isCrit) {
      this.scene.cameras?.main?.shake(120, 0.01);
      this.setTint(0xffd700);
      this.scene.time.delayedCall(100, () => {
        if (this.active && !this.isDead) this.applyTint();
      });
    }

    if (this.currentHP <= 0) {
      this.die();
    }
  }

  flashDamage() {
    this.setTint(0xffffff);

    this.scene.time.delayedCall(100, () => {
      if (!this.isDead && this.active) {
        this.applyTint();
      }
    });
  }

  applyKnockback(force = 50) {
    if (!this.target || this.isDead || this.isCharging) return;

    const resist = this.config.knockbackResist ?? 0;
    const finalForce = Math.max(0, force * (1 - resist));
    if (finalForce <= 1) return;

    const angle = Phaser.Math.Angle.Between(this.target.x, this.target.y, this.x, this.y);
    this.setVelocity(Math.cos(angle) * finalForce, Math.sin(angle) * finalForce);
    this.knockbackUntil = this.scene.time.now + 100;
  }

  die() {
    if (this.isDead) return;
    this.isDead = true;

    this.spawnSplitMinions();
    this.scene.events.emit("enemyKilled", this);

    if (this.isBoss) {
      this.scene.showHordeWarning?.("BOSS DERROTADO!", `${this.displayName} caiu`);
      this.scene.cameras?.main?.shake(360, 0.012);
    }

    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      scale: 0,
      duration: this.isBoss ? 360 : 200,
      onComplete: () => this.destroy()
    });
  }

  spawnSplitMinions() {
    if (!this.config.splitInto || !this.scene?.SpawnDirector) return;

    const count = this.config.splitCount ?? 2;
    for (let i = 0; i < count; i++) {
      const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const x = Phaser.Math.Clamp(this.x + Math.cos(angle) * 38, 24, this.scene.worldWidth - 24);
      const y = Phaser.Math.Clamp(this.y + Math.sin(angle) * 38, 24, this.scene.worldHeight - 24);
      this.scene.SpawnDirector.spawnEnemy(this.config.splitInto, x, y, { countAsEvent: false });
    }
  }

  createBossHud() {
    if (!this.isBoss) return;

    this.bossAura = this.scene.add
      .circle(this.x, this.y, 38, this.config.tint, 0.16)
      .setDepth(4);

    this.bossBarBg = this.scene.add
      .rectangle(this.x, this.y - 54, 96, 8, 0x180018, 0.9)
      .setStrokeStyle(1, 0xffffff, 0.7)
      .setDepth(30);

    this.bossBar = this.scene.add
      .rectangle(this.x - 48, this.y - 54, 96, 8, this.config.tint, 1)
      .setOrigin(0, 0.5)
      .setDepth(31);

    this.bossNameText = this.scene.add
      .text(this.x, this.y - 70, this.displayName, {
        fontSize: "12px",
        color: "#ffffff",
        fontStyle: "bold",
        stroke: "#000",
        strokeThickness: 3
      })
      .setOrigin(0.5)
      .setDepth(32);
  }

  updateBossHud() {
    if (!this.isBoss) return;

    const y = this.y - Math.max(48, this.displayHeight * 0.55);
    const hpPercent = Phaser.Math.Clamp(this.currentHP / this.maxHP, 0, 1);
    const barWidth = 96;

    this.bossAura?.setPosition(this.x, this.y);
    this.bossAura?.setRadius(34 + Math.sin(this.scene.time.now / 180) * 4);
    this.bossBarBg?.setPosition(this.x, y);
    this.bossBar?.setPosition(this.x - barWidth / 2, y);
    if (this.bossBar) this.bossBar.width = barWidth * hpPercent;
    this.bossNameText?.setPosition(this.x, y - 16);
  }

  destroy(fromScene) {
    this.bossAura?.destroy();
    this.bossBarBg?.destroy();
    this.bossBar?.destroy();
    this.bossNameText?.destroy();

    this.bossAura = null;
    this.bossBarBg = null;
    this.bossBar = null;
    this.bossNameText = null;

    super.destroy(fromScene);
  }
}
