import { applySafeAdditiveBlend, visualAlpha } from "../../systems/RenderCompatibility.js";

const BASTIAO_HEAT_AURA_RADIUS = 160;
const BASTIAO_HEAT_AURA_MAX_RADIUS = 260;

const VISUAL_CONFIG = {
  damage_up_1: { group: "damage", color: 0xff3344, accent: 0xffaa44, particles: 14, pulseRadius: 72 },
  damage_up_2: { group: "damage", color: 0xff1133, accent: 0xffdd55, particles: 20, pulseRadius: 84 },
  attack_speed: { group: "attackSpeed", color: 0x00ffcc, accent: 0xffffff, particles: 16, pulseRadius: 70 },
  max_hp_1: { group: "health", color: 0x44ff77, accent: 0xffffff, particles: 16, pulseRadius: 78 },
  regen_hp: { group: "regen", color: 0x33ff99, accent: 0xaaffcc, particles: 14, pulseRadius: 68 },
  move_speed: { group: "speed", color: 0x66ffe8, accent: 0xffffff, particles: 16, pulseRadius: 66 },
  pickup_range: { group: "pickup", color: 0x44ccff, accent: 0xffffff, particles: 18, pulseRadius: 100 },
  crit_chance: { group: "crit", color: 0xffd447, accent: 0xffffff, particles: 16, pulseRadius: 72 },
  crit_damage: { group: "crit", color: 0xffaa00, accent: 0xffffff, particles: 20, pulseRadius: 82 },
  projectile_speed: { group: "projectile", color: 0x9be7ff, accent: 0xffffff, particles: 16, pulseRadius: 74 },
  projectile_pierce: { group: "pierce", color: 0xbd7dff, accent: 0xffffff, particles: 16, pulseRadius: 74 },
  armor: { group: "armor", color: 0x8fd2ff, accent: 0xd9f1ff, particles: 14, pulseRadius: 70 },
  shield: { group: "shield", color: 0x4da6ff, accent: 0xe6f5ff, particles: 18, pulseRadius: 76 },
  knockback: { group: "knockback", color: 0xffb13b, accent: 0xffffff, particles: 18, pulseRadius: 82 },
  aoe: { group: "aoe", color: 0xff9f33, accent: 0xfff0aa, particles: 18, pulseRadius: 120 },
  cooldown_global: { group: "cooldown", color: 0x66aaff, accent: 0xffffff, particles: 16, pulseRadius: 70 },
  xp_gain: { group: "xp", color: 0xb366ff, accent: 0xffffff, particles: 18, pulseRadius: 74 },
  lifesteal: { group: "lifesteal", color: 0xff5da8, accent: 0xffffff, particles: 16, pulseRadius: 72 },
  double_hit: { group: "doubleHit", color: 0xf8f0b0, accent: 0xffcc44, particles: 18, pulseRadius: 76 },
  alquimista_potion_duration: { group: "potionDuration", color: 0x33ff99, accent: 0xffff66, particles: 24, pulseRadius: 96 },
  coveiro_scythe_duration: { group: "scytheDuration", color: 0x9b5cff, accent: 0xe8d6ff, particles: 22, pulseRadius: 92 },
  coveiro_scythe_count: { group: "scytheCount", color: 0xbd7dff, accent: 0xffffff, particles: 26, pulseRadius: 104 },
};

const GROUP_STYLE = {
  damage: { color: 0xff3344, accent: 0xffaa44, speed: 1.9, shape: "spark" },
  attackSpeed: { color: 0x00ffcc, accent: 0xffffff, speed: 3.2, shape: "dash" },
  health: { color: 0x44ff77, accent: 0xffffff, speed: 1.1, shape: "plus" },
  regen: { color: 0x33ff99, accent: 0xaaffcc, speed: 1.25, shape: "mote" },
  speed: { color: 0x66ffe8, accent: 0xffffff, speed: 3.6, shape: "dash" },
  pickup: { color: 0x44ccff, accent: 0xffffff, speed: 1.2, shape: "orb" },
  crit: { color: 0xffd447, accent: 0xffffff, speed: 2.15, shape: "diamond" },
  projectile: { color: 0x9be7ff, accent: 0xffffff, speed: 2.8, shape: "dart" },
  pierce: { color: 0xbd7dff, accent: 0xffffff, speed: 1.85, shape: "needle" },
  armor: { color: 0x8fd2ff, accent: 0xd9f1ff, speed: 0.75, shape: "plate" },
  shield: { color: 0x4da6ff, accent: 0xe6f5ff, speed: 1.45, shape: "orb" },
  knockback: { color: 0xffb13b, accent: 0xffffff, speed: 1.4, shape: "ring" },
  aoe: { color: 0xff9f33, accent: 0xfff0aa, speed: 0.9, shape: "ring" },
  cooldown: { color: 0x66aaff, accent: 0xffffff, speed: 2.7, shape: "dash" },
  xp: { color: 0xb366ff, accent: 0xffffff, speed: 1.6, shape: "orb" },
  lifesteal: { color: 0xff5da8, accent: 0xffffff, speed: 1.55, shape: "drop" },
  doubleHit: { color: 0xf8f0b0, accent: 0xffcc44, speed: 2.35, shape: "twin" },
  potionDuration: { color: 0x33ff99, accent: 0xffff66, speed: 1.35, shape: "drop" },
  scytheDuration: { color: 0x9b5cff, accent: 0xe8d6ff, speed: 1.9, shape: "ring" },
  scytheCount: { color: 0xbd7dff, accent: 0xffffff, speed: 2.25, shape: "needle" },
};

const BODY_RING_GROUPS = new Set([
  "damage",
  "attackSpeed",
  "health",
  "regen",
  "speed",
  "crit",
  "projectile",
  "pierce",
  "cooldown",
  "xp",
  "lifesteal",
  "doubleHit",
  "potionDuration",
  "scytheDuration",
  "scytheCount",
]);

const IMPACT_STYLE = {
  damage: { shake: 0.006, flashAlpha: 0.28, label: "RUPTURA" },
  attackSpeed: { shake: 0.004, flashAlpha: 0.22, label: "RITMO" },
  health: { shake: 0.003, flashAlpha: 0.2, label: "VIGOR" },
  regen: { shake: 0.003, flashAlpha: 0.2, label: "RENOVAR" },
  speed: { shake: 0.004, flashAlpha: 0.2, label: "IMPULSO" },
  pickup: { shake: 0.003, flashAlpha: 0.2, label: "ATRACAO" },
  crit: { shake: 0.007, flashAlpha: 0.26, label: "PRECISAO" },
  projectile: { shake: 0.004, flashAlpha: 0.2, label: "DISPARO" },
  pierce: { shake: 0.005, flashAlpha: 0.22, label: "PERFURAR" },
  armor: { shake: 0.004, flashAlpha: 0.22, label: "CASCO" },
  shield: { shake: 0.004, flashAlpha: 0.24, label: "BARREIRA" },
  knockback: { shake: 0.007, flashAlpha: 0.25, label: "IMPACTO" },
  aoe: { shake: 0.006, flashAlpha: 0.24, label: "DOMINIO" },
  cooldown: { shake: 0.003, flashAlpha: 0.2, label: "FLUXO" },
  xp: { shake: 0.003, flashAlpha: 0.22, label: "ASCENDER" },
  lifesteal: { shake: 0.004, flashAlpha: 0.22, label: "DRENAR" },
  doubleHit: { shake: 0.006, flashAlpha: 0.25, label: "ECO" },
  potionDuration: { shake: 0.005, flashAlpha: 0.25, label: "ELIXIR" },
  scytheDuration: { shake: 0.005, flashAlpha: 0.24, label: "ORBITA" },
  scytheCount: { shake: 0.007, flashAlpha: 0.27, label: "CEIFAR" },
};

export default class UpgradeVisualEffects {
  constructor(player) {
    this.player = player;
    this.scene = player.scene;
    this.groups = new Map();
    this.transients = new Set();
    this.lastSpeedTrailAt = 0;
    this.lastRegenMoteAt = 0;
    this.lastLifestealMoteAt = 0;
    this.lastAmbientAt = 0;
    this.upgradeStreak = 0;
    this.streakResetTimer = null;

    this.groundGraphics = applySafeAdditiveBlend(
      this.scene,
      this.scene.add
        .graphics()
        .setDepth(-0.25)
    );

    this.bodyGraphics = applySafeAdditiveBlend(
      this.scene,
      this.scene.add
        .graphics()
        .setDepth(9)
    );
  }

  applyUpgrade(upgradeId, upgradeName = "") {
    let cfg = VISUAL_CONFIG[upgradeId] ?? {
      group: "generic",
      color: 0xffffff,
      accent: 0xffffff,
      particles: 12,
      pulseRadius: 68,
    };

    if (upgradeId === "aoe" && this.player?.classKey === "alquimista") {
      cfg = { ...cfg, color: 0x33ff99, accent: 0xffff66, particles: 22 };
    }

    if (upgradeId === "aoe" && this.player?.classKey === "coveiro") {
      cfg = { ...cfg, color: 0xb366ff, accent: 0xffffff };
    }

    this.addGroup(cfg.group, cfg);
    this.bumpStreak();
    this.createImpactJuice(cfg, upgradeName);
    this.createBurst(cfg, upgradeName);

    if (cfg.group === "pickup") {
      this.createRangePulse(this.getPickupRadius(), cfg.color, "COLETA");
    }

    if (cfg.group === "aoe") {
      this.createRangePulse(this.getAreaPreviewRadius(), cfg.color, "AREA");
    }

    if (cfg.group === "potionDuration") {
      this.createPotionUpgradeSplash(cfg);
    }

    if (cfg.group === "scytheDuration" || cfg.group === "scytheCount") {
      this.createScytheUpgradeSigil(cfg);
    }
  }

  addGroup(group, cfg) {
    const style = GROUP_STYLE[group] ?? cfg;
    const current = this.groups.get(group) ?? {
      count: 0,
      color: style.color ?? cfg.color,
      accent: style.accent ?? cfg.accent,
      speed: style.speed ?? 1.5,
      shape: style.shape ?? "orb",
      lastAt: 0,
    };

    current.count += 1;
    current.lastAt = this.scene.time.now;
    this.groups.set(group, current);
  }

  bumpStreak() {
    this.upgradeStreak += 1;
    this.streakResetTimer?.remove?.(false);
    this.streakResetTimer = this.scene.time.delayedCall(6500, () => {
      this.upgradeStreak = 0;
      this.streakResetTimer = null;
    });
  }

  update() {
    if (!this.player?.active || !this.scene) return;

    this.drawGroundRanges();
    this.drawBodyAuras();
    this.spawnAmbientParticles();
  }

  drawGroundRanges() {
    const g = this.groundGraphics;
    if (!g) return;

    const p = this.player;
    const time = this.scene.time.now / 1000;

    g.clear();

    if (this.groups.has("pickup")) {
      const radius = this.getPickupRadius();
      const alpha = this.fxAlpha(0.13 + Math.sin(time * 2.2) * 0.035);
      this.drawDashedCircle(g, p.x, p.y, radius, 0x44ccff, alpha, 20, 2);
      g.lineStyle(1, 0xffffff, this.fxAlpha(0.08));
      g.strokeCircle(p.x, p.y, radius * 0.72);
    }

    if (this.groups.has("aoe")) {
      const radius = this.getAreaPreviewRadius();
      const center = this.getAreaPreviewCenter();
      const isPotionArea = p.classConfig?.weaponKey === "frascoInstavel";
      const color = isPotionArea ? 0x33ff99 : 0xff9f33;
      const accent = isPotionArea ? 0xffff66 : 0xfff0aa;
      const alpha = this.fxAlpha(0.12 + Math.sin(time * 1.8 + 1.2) * 0.035);
      g.lineStyle(3, color, alpha);
      g.strokeCircle(center.x, center.y, radius);
      g.lineStyle(1, accent, this.fxAlpha(alpha * 0.7));
      g.strokeCircle(center.x, center.y, radius * 0.92);
    }
  }

  drawBodyAuras() {
    const g = this.bodyGraphics;
    if (!g) return;

    const p = this.player;
    const time = this.scene.time.now / 1000;
    const x = p.x;
    const y = p.y;

    g.clear();

    this.drawShield(g, x, y, time);
    this.drawArmor(g, x, y, time);
    this.drawKnockbackPulse(g, x, y, time);
    this.drawCoreCharge(g, x, y, time);

    const entries = [...this.groups.entries()]
      .filter(([group]) => BODY_RING_GROUPS.has(group))
      .sort((a, b) => a[1].lastAt - b[1].lastAt);

    entries.forEach(([group, entry], index) => {
      this.drawUpgradeRing(g, x, y, time, group, entry, index);
      this.drawOrbitMotif(g, x, y, time, group, entry, index);
    });
  }

  drawShield(g, x, y, time) {
    const shield = this.getStat("shield", 0);
    if (shield <= 0) return;

    const strength = Phaser.Math.Clamp(shield / 150, 0.25, 1);
    const radius = 48 + Math.sin(time * 4) * 3;

    g.fillStyle(0x4da6ff, this.fxAlpha(0.08 + strength * 0.1));
    g.fillCircle(x, y, radius);
    g.lineStyle(3, 0x9fd4ff, this.fxAlpha(0.35 + strength * 0.35));
    g.strokeCircle(x, y, radius);
    g.lineStyle(1, 0xffffff, this.fxAlpha(0.25));
    g.strokeCircle(x, y, radius + 5);
  }

  drawArmor(g, x, y, time) {
    const armor = this.getStat("armor", 0);
    if (armor <= 0 && !this.groups.has("armor")) return;

    const radius = 57 + Math.sin(time * 1.4) * 1.5;
    const segments = 6;
    const arcSize = Math.PI / 8;
    const armorAlpha = this.fxAlpha(Phaser.Math.Clamp(0.22 + armor * 0.025, 0.22, 0.58));

    g.lineStyle(5, 0x8fd2ff, armorAlpha);

    for (let i = 0; i < segments; i++) {
      const angle = time * 0.45 + (Math.PI * 2 * i) / segments;
      g.beginPath();
      g.arc(x, y, radius, angle - arcSize, angle + arcSize);
      g.strokePath();
    }
  }

  drawKnockbackPulse(g, x, y, time) {
    if (!this.groups.has("knockback")) return;

    const progress = (time * 0.95) % 1;
    const radius = 58 + progress * 38;
    const alpha = this.fxAlpha((1 - progress) * 0.26);

    g.lineStyle(3, 0xffb13b, alpha);
    g.strokeCircle(x, y, radius);
  }

  drawCoreCharge(g, x, y, time) {
    if (this.groups.size === 0) return;

    const entries = [...this.groups.values()];
    const totalStacks = entries.reduce((sum, entry) => sum + entry.count, 0);
    const primary = entries[entries.length - 1] ?? entries[0];
    const radius = 24 + Math.min(20, totalStacks * 1.4) + Math.sin(time * 5.2) * 2;
    const alpha = this.fxAlpha(0.07 + Math.min(0.16, totalStacks * 0.012));

    g.fillStyle(primary.color, alpha);
    g.fillCircle(x, y, radius);
    g.lineStyle(1, primary.accent, this.fxAlpha(0.22));
    g.strokeCircle(x, y, radius + 5);

    const spokes = Math.min(10, 4 + Math.floor(totalStacks / 2));
    g.lineStyle(2, primary.color, this.fxAlpha(0.24));
    for (let i = 0; i < spokes; i++) {
      const angle = time * 1.8 + (Math.PI * 2 * i) / spokes;
      const inner = radius + 8;
      const outer = radius + 14 + Math.sin(time * 4 + i) * 4;
      g.beginPath();
      g.moveTo(x + Math.cos(angle) * inner, y + Math.sin(angle) * inner);
      g.lineTo(x + Math.cos(angle) * outer, y + Math.sin(angle) * outer);
      g.strokePath();
    }
  }

  drawUpgradeRing(g, x, y, time, group, entry, index) {
    const radius = 36 + (index % 6) * 5 + Math.floor(index / 6) * 3;
    const pulse = this.fxAlpha(0.22 + Math.sin(time * entry.speed + index) * 0.08);
    const lineWidth = entry.count > 1 ? 2 : 1;

    g.lineStyle(lineWidth, entry.color, pulse);
    g.strokeCircle(x, y, radius);

    if (entry.count > 1 && group !== "speed") {
      g.lineStyle(1, entry.accent, this.fxAlpha(0.12));
      g.strokeCircle(x, y, radius + Math.min(10, entry.count * 2));
    }
  }

  drawOrbitMotif(g, x, y, time, group, entry, index) {
    const orbitRadius = 42 + (index % 5) * 7;
    const dots = Math.min(4, Math.max(1, entry.count));
    const baseAngle = time * entry.speed + index * 0.8;

    for (let i = 0; i < dots; i++) {
      const angle = baseAngle + (Math.PI * 2 * i) / dots;
      const px = x + Math.cos(angle) * orbitRadius;
      const py = y + Math.sin(angle) * orbitRadius;

      this.drawShape(g, px, py, angle, entry.shape, entry.color, entry.accent, group);
    }
  }

  drawShape(g, x, y, angle, shape, color, accent, group) {
    const tx = Math.cos(angle + Math.PI / 2);
    const ty = Math.sin(angle + Math.PI / 2);

    switch (shape) {
      case "dash":
      case "dart":
        g.lineStyle(shape === "dart" ? 3 : 2, color, this.fxAlpha(0.82));
        g.beginPath();
        g.moveTo(x - tx * 6, y - ty * 6);
        g.lineTo(x + tx * 6, y + ty * 6);
        g.strokePath();
        g.fillStyle(accent, this.fxAlpha(0.45));
        g.fillCircle(x, y, 2);
        break;

      case "spark":
        g.fillStyle(color, this.fxAlpha(0.82));
        g.fillRect(x - 3, y - 3, 6, 6);
        g.lineStyle(1, accent, this.fxAlpha(0.45));
        g.strokeCircle(x, y, 7);
        break;

      case "plus":
        g.fillStyle(color, this.fxAlpha(0.82));
        g.fillRect(x - 2, y - 7, 4, 14);
        g.fillRect(x - 7, y - 2, 14, 4);
        break;

      case "diamond":
        g.fillStyle(color, this.fxAlpha(0.86));
        g.fillTriangle(x, y - 7, x + 7, y, x, y + 7);
        g.fillTriangle(x, y - 7, x - 7, y, x, y + 7);
        g.fillStyle(accent, this.fxAlpha(0.55));
        g.fillCircle(x, y, 2);
        break;

      case "needle":
        g.lineStyle(2, color, this.fxAlpha(0.85));
        g.beginPath();
        g.moveTo(x - tx * 9, y - ty * 9);
        g.lineTo(x + tx * 9, y + ty * 9);
        g.strokePath();
        g.fillStyle(accent, this.fxAlpha(0.5));
        g.fillCircle(x, y, 3);
        break;

      case "drop":
        g.fillStyle(color, this.fxAlpha(0.82));
        g.fillCircle(x, y + 2, 5);
        g.fillTriangle(x, y - 8, x + 5, y + 1, x - 5, y + 1);
        break;

      case "twin":
        g.fillStyle(color, this.fxAlpha(0.82));
        g.fillCircle(x - 4, y, 4);
        g.fillStyle(accent, this.fxAlpha(0.82));
        g.fillCircle(x + 5, y, 4);
        break;

      case "plate":
        g.lineStyle(3, color, this.fxAlpha(0.75));
        g.strokeRect(x - 5, y - 6, 10, 12);
        break;

      case "ring":
        g.lineStyle(2, color, this.fxAlpha(group === "aoe" ? 0.65 : 0.78));
        g.strokeCircle(x, y, 7);
        break;

      case "mote":
      case "orb":
      default:
        g.fillStyle(color, this.fxAlpha(0.82));
        g.fillCircle(x, y, 5);
        g.lineStyle(1, accent, this.fxAlpha(0.45));
        g.strokeCircle(x, y, 8);
        break;
    }
  }

  spawnAmbientParticles() {
    const now = this.scene.time.now;
    const p = this.player;

    if (this.groups.has("speed") && now - this.lastSpeedTrailAt > 90 && this.isMoving()) {
      this.lastSpeedTrailAt = now;
      this.spawnDriftParticle(p.x, p.y + 8, 0x66ffe8, 0.28, 180, 14);
    }

    if (this.groups.has("regen") && now - this.lastRegenMoteAt > 650) {
      this.lastRegenMoteAt = now;
      this.spawnDriftParticle(
        p.x + Phaser.Math.Between(-18, 18),
        p.y + Phaser.Math.Between(-12, 12),
        0x33ff99,
        0.42,
        520,
        -28
      );
    }

    if (this.groups.has("lifesteal") && now - this.lastLifestealMoteAt > 760) {
      this.lastLifestealMoteAt = now;
      this.spawnDriftParticle(
        p.x + Phaser.Math.Between(-20, 20),
        p.y + Phaser.Math.Between(-10, 16),
        0xff5da8,
        0.38,
        560,
        -24
      );
    }

    if (this.groups.size > 0 && now - this.lastAmbientAt > 260) {
      this.lastAmbientAt = now;
      const entries = [...this.groups.entries()];
      const [group, entry] = entries[Phaser.Math.Between(0, entries.length - 1)];
      const countBonus = Math.min(2, Math.floor(entry.count / 2));

      for (let i = 0; i <= countBonus; i++) {
        this.spawnAmbientSignatureParticle(group, entry);
      }
    }
  }

  spawnAmbientSignatureParticle(group, entry) {
    const p = this.player;
    const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
    const radius = Phaser.Math.Between(32, 58 + Math.min(42, entry.count * 5));
    const x = p.x + Math.cos(angle) * radius;
    const y = p.y + Math.sin(angle) * radius;
    const drift = group === "speed" || group === "attackSpeed" || group === "cooldown" ? 30 : -26;
    const alpha = group === "armor" || group === "shield" ? 0.34 : 0.28;
    this.spawnDriftParticle(x, y, entry.color, alpha, Phaser.Math.Between(360, 620), drift);
  }

  createImpactJuice(cfg, upgradeName) {
    const scene = this.scene;
    const p = this.player;
    const impact = IMPACT_STYLE[cfg.group] ?? { shake: 0.004, flashAlpha: 0.2, label: "UPGRADE" };

    scene.cameras?.main?.shake?.(150, impact.shake);
    scene.cameras?.main?.flash?.(90, (cfg.color >> 16) & 255, (cfg.color >> 8) & 255, cfg.color & 255, false);

    this.createScreenFlash(cfg.color, impact.flashAlpha);
    this.createUpgradeLabel(cfg, upgradeName || impact.label, impact.label);
    this.createRadialLances(cfg);
    this.spawnSpiralParticles(cfg);
    this.flashPlayerTint(cfg);
  }

  createScreenFlash(color, alpha) {
    const cam = this.scene.cameras?.main;
    if (!cam) return;

    const overlay = this.scene.add
      .rectangle(cam.width / 2, cam.height / 2, cam.width, cam.height, color, this.fxAlpha(alpha))
      .setDepth(15)
      .setScrollFactor(0);
    applySafeAdditiveBlend(this.scene, overlay);
    this.track(overlay);

    this.scene.tweens.add({
      targets: overlay,
      alpha: 0,
      duration: 180,
      ease: "Cubic.Out",
      onComplete: () => this.destroyTransient(overlay),
    });
  }

  createUpgradeLabel(cfg, upgradeName, fallbackLabel) {
    const scene = this.scene;
    const p = this.player;
    const stackText = this.upgradeStreak > 1 ? ` x${this.upgradeStreak}` : "";
    const label = scene.add
      .text(p.x, p.y - 76, `${fallbackLabel}${stackText}`, {
        fontSize: "18px",
        fill: "#ffffff",
        fontStyle: "bold",
        stroke: "#000000",
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(18);

    const sub = scene.add
      .text(p.x, p.y - 54, upgradeName, {
        fontSize: "13px",
        fill: `#${cfg.accent.toString(16).padStart(6, "0")}`,
        fontStyle: "bold",
        stroke: "#000000",
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(18);

    this.track(label);
    this.track(sub);

    scene.tweens.add({
      targets: [label, sub],
      y: "-=34",
      alpha: 0,
      scaleX: 1.16,
      scaleY: 1.16,
      duration: 850,
      ease: "Cubic.Out",
      onUpdate: () => {
        if (!p.active) return;
        label.x = p.x;
        sub.x = p.x;
      },
      onComplete: () => {
        this.destroyTransient(label);
        this.destroyTransient(sub);
      },
    });
  }

  createRadialLances(cfg) {
    const scene = this.scene;
    const p = this.player;
    const g = scene.add.graphics().setDepth(16);
    applySafeAdditiveBlend(scene, g);
    this.track(g);

    const rays = Math.min(18, 8 + Math.floor((cfg.particles ?? 12) / 2));
    const state = { progress: 0 };

    scene.tweens.add({
      targets: state,
      progress: 1,
      duration: 420,
      ease: "Cubic.Out",
      onUpdate: () => {
        if (!p.active) return;
        const progress = state.progress;
        const alpha = this.fxAlpha((1 - progress) * 0.72);
        const inner = 16 + progress * 24;
        const outer = (cfg.pulseRadius ?? 78) * (1.1 + progress * 1.1);

        g.clear();
        g.lineStyle(2, cfg.color, alpha);
        for (let i = 0; i < rays; i++) {
          const angle = (Math.PI * 2 * i) / rays + progress * 0.7;
          g.beginPath();
          g.moveTo(p.x + Math.cos(angle) * inner, p.y + Math.sin(angle) * inner);
          g.lineTo(p.x + Math.cos(angle) * outer, p.y + Math.sin(angle) * outer);
          g.strokePath();
        }
      },
      onComplete: () => this.destroyTransient(g),
    });
  }

  spawnSpiralParticles(cfg) {
    const scene = this.scene;
    const p = this.player;
    const count = Math.min(24, Math.max(10, (cfg.particles ?? 12) + 4));
    const colors = [cfg.color, cfg.accent, 0xffffff];

    for (let i = 0; i < count; i++) {
      const angle = i * 0.72;
      const startDistance = Phaser.Math.Between(14, 28);
      const endDistance = Phaser.Math.Between(64, (cfg.pulseRadius ?? 78) + 42);
      const color = colors[i % colors.length];
      const particle = scene.add
        .circle(
          p.x + Math.cos(angle) * startDistance,
          p.y + Math.sin(angle) * startDistance,
          Phaser.Math.Between(3, 6),
          color,
          this.fxAlpha(0.86)
        )
        .setDepth(17);
      applySafeAdditiveBlend(scene, particle);
      this.track(particle);

      scene.tweens.add({
        targets: particle,
        x: p.x + Math.cos(angle + 1.25) * endDistance,
        y: p.y + Math.sin(angle + 1.25) * endDistance,
        alpha: 0,
        scaleX: 0.18,
        scaleY: 0.18,
        duration: Phaser.Math.Between(420, 760),
        ease: "Cubic.Out",
        onComplete: () => this.destroyTransient(particle),
      });
    }
  }

  flashPlayerTint(cfg) {
    const p = this.player;
    if (!p?.setTint || !p?.clearTint) return;

    p.setTint(cfg.accent);
    this.scene.time.delayedCall(90, () => {
      if (p.active) p.setTint(cfg.color);
    });
    this.scene.time.delayedCall(180, () => {
      if (p.active) p.clearTint();
    });
  }

  createBurst(cfg) {
    const scene = this.scene;
    const p = this.player;
    const pulseRadius = cfg.group === "pickup"
      ? Math.min(this.getPickupRadius(), 220)
      : cfg.group === "aoe"
        ? Math.min(this.getAreaPreviewRadius(), 260)
        : cfg.pulseRadius;

    const ring = scene.add
      .circle(p.x, p.y, pulseRadius * 0.45, cfg.color, this.fxAlpha(0.12))
      .setStrokeStyle(4, cfg.color, 0.95)
      .setDepth(16);
    applySafeAdditiveBlend(scene, ring);

    this.track(ring);

    scene.tweens.add({
      targets: ring,
      scaleX: 2.1,
      scaleY: 2.1,
      alpha: 0,
      duration: 620,
      ease: "Cubic.Out",
      onUpdate: () => {
        if (ring.active && p.active) ring.setPosition(p.x, p.y);
      },
      onComplete: () => this.destroyTransient(ring),
    });

    const echo = scene.add
      .circle(p.x, p.y, pulseRadius * 0.28, cfg.accent, this.fxAlpha(0.08))
      .setStrokeStyle(2, cfg.accent, 0.65)
      .setDepth(15);
    applySafeAdditiveBlend(scene, echo);
    this.track(echo);

    scene.tweens.add({
      targets: echo,
      scaleX: 3.1,
      scaleY: 3.1,
      alpha: 0,
      duration: 880,
      delay: 80,
      ease: "Sine.Out",
      onUpdate: () => {
        if (echo.active && p.active) echo.setPosition(p.x, p.y);
      },
      onComplete: () => this.destroyTransient(echo),
    });

    this.spawnBurstParticles(cfg);
  }

  spawnBurstParticles(cfg) {
    const scene = this.scene;
    const p = this.player;
    const count = cfg.particles ?? 12;
    const colors = [cfg.color, cfg.accent, 0xffffff];

    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Phaser.Math.FloatBetween(-0.12, 0.12);
      const distance = Phaser.Math.Between(34, cfg.pulseRadius ?? 76);
      const size = Phaser.Math.Between(3, 6);
      const particle = scene.add
        .rectangle(p.x, p.y, size, size, colors[i % colors.length], 0.95)
        .setDepth(17)
        .setAngle(Phaser.Math.Between(0, 90));
      applySafeAdditiveBlend(scene, particle);

      this.track(particle);

      scene.tweens.add({
        targets: particle,
        x: p.x + Math.cos(angle) * distance,
        y: p.y + Math.sin(angle) * distance,
        angle: particle.angle + Phaser.Math.Between(90, 220),
        alpha: 0,
        scaleX: 0.25,
        scaleY: 0.25,
        duration: Phaser.Math.Between(320, 620),
        ease: "Cubic.Out",
        onComplete: () => this.destroyTransient(particle),
      });
    }
  }

  createRangePulse(radius, color, label = "") {
    const scene = this.scene;
    const p = this.player;
    const ring = scene.add
      .graphics()
      .setDepth(2);
    applySafeAdditiveBlend(scene, ring);
    const state = { progress: 0 };

    this.track(ring);

    scene.tweens.add({
      targets: state,
      progress: 1,
      duration: 1100,
      ease: "Cubic.Out",
      onUpdate: () => {
        if (!p.active) return;
        const progress = state.progress;
        const alpha = this.fxAlpha(0.85 * (1 - progress));
        const center = label === "AREA" ? this.getAreaPreviewCenter() : { x: p.x, y: p.y };
        ring.clear();
        ring.lineStyle(5, color, alpha);
        ring.strokeCircle(center.x, center.y, radius * (0.88 + progress * 0.14));
        ring.lineStyle(1, 0xffffff, alpha * 0.55);
        ring.strokeCircle(center.x, center.y, radius);
      },
      onComplete: () => this.destroyTransient(ring),
    });
  }

  createScytheUpgradeSigil(cfg) {
    const scene = this.scene;
    const p = this.player;
    const sigil = scene.add
      .graphics()
      .setDepth(18);
    applySafeAdditiveBlend(scene, sigil);

    const state = { progress: 0, spin: 0 };
    this.track(sigil);

    scene.tweens.add({
      targets: state,
      progress: 1,
      spin: Math.PI * 2,
      duration: 950,
      ease: "Cubic.Out",
      onUpdate: () => {
        if (!p.active) return;

        const progress = state.progress;
        const alpha = this.fxAlpha((1 - progress) * 0.78);
        const radius = 34 + progress * 62;
        const x = p.x;
        const y = p.y;

        sigil.clear();
        sigil.lineStyle(4, cfg.color, alpha);
        sigil.beginPath();
        sigil.arc(x, y, radius, state.spin - Math.PI * 0.8, state.spin + Math.PI * 0.75);
        sigil.strokePath();

        sigil.lineStyle(2, cfg.accent, alpha * 0.85);
        sigil.beginPath();
        sigil.arc(x, y, radius * 0.68, -state.spin + Math.PI * 0.15, -state.spin + Math.PI * 1.72);
        sigil.strokePath();

        for (let i = 0; i < 3; i++) {
          const angle = state.spin + (Math.PI * 2 * i) / 3;
          const bladeX = x + Math.cos(angle) * radius;
          const bladeY = y + Math.sin(angle) * radius;
          sigil.fillStyle(cfg.accent, alpha);
          sigil.fillTriangle(
            bladeX,
            bladeY,
            bladeX - Math.cos(angle - 0.7) * 12,
            bladeY - Math.sin(angle - 0.7) * 12,
            bladeX - Math.cos(angle + 0.7) * 12,
            bladeY - Math.sin(angle + 0.7) * 12
          );
        }
      },
      onComplete: () => this.destroyTransient(sigil),
    });
  }

  createPotionUpgradeSplash(cfg) {
    const scene = this.scene;
    const p = this.player;
    const pool = scene.add
      .graphics()
      .setDepth(3);
    applySafeAdditiveBlend(scene, pool);

    const state = { progress: 0 };
    this.track(pool);

    scene.tweens.add({
      targets: state,
      progress: 1,
      duration: 1050,
      ease: "Cubic.Out",
      onUpdate: () => {
        if (!p.active) return;

        const progress = state.progress;
        const alpha = this.fxAlpha((1 - progress) * 0.72);
        const radius = 28 + progress * 58;
        const x = p.x;
        const y = p.y + 8;

        pool.clear();
        pool.fillStyle(cfg.color, alpha * 0.25);
        pool.fillEllipse(x, y, radius * 1.35, radius * 0.7);
        pool.lineStyle(3, cfg.accent, alpha);
        pool.strokeEllipse(x, y, radius * 1.45, radius * 0.78);

        for (let i = 0; i < 7; i++) {
          const angle = progress * Math.PI * 2 + (Math.PI * 2 * i) / 7;
          const bubbleRadius = radius * (0.35 + (i % 3) * 0.18);
          const bx = x + Math.cos(angle) * bubbleRadius;
          const by = y + Math.sin(angle) * bubbleRadius * 0.55;
          pool.fillStyle(i % 2 === 0 ? cfg.accent : cfg.color, alpha * 0.8);
          pool.fillCircle(bx, by, 3 + (i % 3));
        }
      },
      onComplete: () => this.destroyTransient(pool),
    });
  }

  spawnDriftParticle(x, y, color, alpha, duration, yOffset) {
    const particle = this.scene.add
      .circle(x, y, 6, color, this.fxAlpha(alpha))
      .setDepth(8);
    applySafeAdditiveBlend(this.scene, particle);

    this.track(particle);

    this.scene.tweens.add({
      targets: particle,
      y: y + yOffset,
      x: x + Phaser.Math.Between(-10, 10),
      alpha: 0,
      scaleX: 0.3,
      scaleY: 0.3,
      duration,
      ease: "Sine.Out",
      onComplete: () => this.destroyTransient(particle),
    });
  }

  drawDashedCircle(g, x, y, radius, color, alpha, segments, width) {
    const dashRatio = 0.55;
    g.lineStyle(width, color, alpha);

    for (let i = 0; i < segments; i++) {
      const start = (Math.PI * 2 * i) / segments;
      const end = start + (Math.PI * 2 / segments) * dashRatio;
      g.beginPath();
      g.arc(x, y, radius, start, end);
      g.strokePath();
    }
  }

  fxAlpha(alpha) {
    return visualAlpha(this.scene, alpha);
  }

  getPickupRadius() {
    return Math.max(80, this.player.magnetRadius ?? this.getStat("pickupRadius", 1) * 100);
  }

  getAreaPreviewRadius() {
    const aoe = this.getStat("aoe", 1);
    const weaponKey = this.player.classConfig?.weaponKey;

    if (weaponKey === "frascoInstavel") return 60 * this.getStat("potionArea", aoe);
    if (weaponKey === "foiceEnferrujada") return this.getStat("scytheRange", 300) * aoe;
    if (weaponKey === "pilarCombustao") {
      return Math.min(BASTIAO_HEAT_AURA_MAX_RADIUS, BASTIAO_HEAT_AURA_RADIUS * aoe);
    }

    if (weaponKey === "sinoPurificacao") return 120 * aoe;

    return 450 * aoe;
  }

  getAreaPreviewCenter() {
    const p = this.player;

    if (p.classConfig?.weaponKey !== "pilarCombustao") {
      return { x: p.x, y: p.y };
    }

    const originX = p.originX ?? 0.5;
    const originY = p.originY ?? 0.5;

    return {
      x: p.x + (0.5 - originX) * (p.displayWidth || p.width || 0),
      y: p.y + (0.5 - originY) * (p.displayHeight || p.height || 0),
    };
  }

  getStat(key, fallback = 0) {
    if (typeof this.player?.getStat === "function") {
      return this.player.getStat(key, fallback);
    }

    return fallback;
  }

  isMoving() {
    const body = this.player.body;
    if (!body?.velocity) return false;
    return Math.abs(body.velocity.x) + Math.abs(body.velocity.y) > 10;
  }

  track(gameObject) {
    this.transients.add(gameObject);
    return gameObject;
  }

  destroyTransient(gameObject) {
    this.transients.delete(gameObject);
    gameObject?.destroy?.();
  }

  destroy() {
    this.streakResetTimer?.remove?.(false);
    this.groundGraphics?.destroy();
    this.bodyGraphics?.destroy();
    this.transients.forEach((gameObject) => gameObject?.destroy?.());
    this.transients.clear();
    this.groups.clear();
    this.player = null;
    this.scene = null;
  }
}
