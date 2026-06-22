import { applySafeAdditiveBlend, visualAlpha } from "../RenderCompatibility.js";

const MAX_HEAT = 100;
const OVERHEAT_DURATION = 6000;
const OVERHEAT_SPEED_BOOST = 1.35;
const OVERHEAT_DAMAGE_BOOST = 1.35;
const HEAT_AURA_RADIUS = 160;
const HEAT_AURA_MAX_RADIUS = 260;
const HEAT_AURA_TICK_RATE = 550;
const HEAT_AURA_DAMAGE = {
  close: 22,
  mid: 16.5,
  far: 11
};

export default class PassiveBastiao {
  constructor(scene, player) {
    this.scene = scene;
    this.player = player;

    this.isOverheating = false;
    this.superReady = false;
    this.overheatEndsAt = 0;

    this.overheatingAura = null;
    this.overheatingCore = null;
    this.overheatingUpdate = null;

    this.heatAuraOuter = null;
    this.heatAuraMid = null;
    this.heatAuraCore = null;
    this.heatAuraUpdate = null;
    this.heatAuraTick = null;
    this.nextHeatEmberAt = 0;

    this.tempEvents = [];
    this.takeDamageHandler = null;
    this.attackHandler = null;
  }

  activate() {
    const player = this.player;

    this.reset();

    if (this.scene.passiveSystem.current !== "bastiao") return;

    player.currentHeat = 0;
    player.heatThreshold = MAX_HEAT;
    player.tempSpeedBoost = 1;
    player.tempDamageBoost = 1;

    this.takeDamageHandler = (damage, info = {}) => {
      if (this.scene.passiveSystem.current !== "bastiao") return;

      const rawDamage = Math.max(info.rawAmount ?? damage, damage, 0);
      this.addHeat(Math.max(8, rawDamage * 1.4));
      this.flashHeatVent();
    };

    this.attackHandler = () => {
      if (this.scene.passiveSystem.current !== "bastiao") return;
      this.addHeat(this.isOverheating ? 2 : 4);
    };

    player.onTakeDamage = this.takeDamageHandler;
    player.onAttack = this.attackHandler;

    this.ensureHUD();
    this.ensureHeatAura();
    this.updateHUD();
  }

  getPlayerCenter() {
    const player = this.player;
    const originX = player.originX ?? 0.5;
    const originY = player.originY ?? 0.5;

    return {
      x: player.x + (0.5 - originX) * (player.displayWidth || player.width || 0),
      y: player.y + (0.5 - originY) * (player.displayHeight || player.height || 0),
    };
  }

  getHeatAuraRadius() {
    const aoe = this.player.getStat ? this.player.getStat("aoe", 1) : 1;
    return Math.min(HEAT_AURA_MAX_RADIUS, HEAT_AURA_RADIUS * aoe);
  }

  getHeatAuraDamage(distance, radius) {
    if (distance <= radius * 0.34) return HEAT_AURA_DAMAGE.close;
    if (distance <= radius * 0.67) return HEAT_AURA_DAMAGE.mid;
    return HEAT_AURA_DAMAGE.far;
  }

  getHeatAuraDamageMultiplier() {
    const player = this.player;
    const baseDamage = player.classConfig?.stats?.damage ?? 1;
    const currentDamage = player.getStat ? player.getStat("damage", baseDamage) : baseDamage;
    const upgradeMultiplier = baseDamage > 0 ? currentDamage / baseDamage : currentDamage;

    return Math.max(0.1, upgradeMultiplier) * (player.tempDamageBoost || 1);
  }

  ensureHeatAura() {
    if (this.scene.passiveSystem.current !== "bastiao") return false;
    if (this.heatAuraTick) return true;

    const scene = this.scene;
    const player = this.player;
    const radius = this.getHeatAuraRadius();
    const { x, y } = this.getPlayerCenter();

    this.heatAuraOuter = applySafeAdditiveBlend(
      scene,
      scene.add.graphics().setDepth(-0.35)
    );
    this.heatAuraMid = applySafeAdditiveBlend(
      scene,
      scene.add.graphics().setDepth(-0.3)
    );
    this.heatAuraCore = applySafeAdditiveBlend(
      scene,
      scene.add.graphics().setDepth(-0.25)
    );

    this.drawHeatAura(x, y, radius);

    this.heatAuraUpdate = () => {
      if (this.scene.passiveSystem.current !== "bastiao") return;

      const currentRadius = this.getHeatAuraRadius();
      const center = this.getPlayerCenter();

      this.drawHeatAura(center.x, center.y, currentRadius);

      if (scene.time.now >= this.nextHeatEmberAt) {
        this.nextHeatEmberAt = scene.time.now + Phaser.Math.Between(120, 220);
        this.spawnHeatEmbers(center.x, center.y, this.isOverheating ? 3 : 1, currentRadius);
      }
    };

    scene.events.on("update", this.heatAuraUpdate);

    this.heatAuraTick = scene.time.addEvent({
      delay: HEAT_AURA_TICK_RATE,
      loop: true,
      callback: () => {
        if (this.scene.passiveSystem.current !== "bastiao") return;
        if (scene.physics.world?.isPaused || scene.runEnded || !scene.isGameStarted) return;
        if (!player.active || player.currentHP <= 0) return;

        const currentRadius = this.getHeatAuraRadius();
        const center = this.getPlayerCenter();
        let hitAny = false;

        scene.enemies.children.iterate((enemy) => {
          if (!enemy || !enemy.active || enemy.isDead) return;

          const distance = Phaser.Math.Distance.Between(enemy.x, enemy.y, center.x, center.y);
          if (distance > currentRadius) return;

          const damage = this.getHeatAuraDamage(distance, currentRadius);
          enemy.takeDamage?.(damage * this.getHeatAuraDamageMultiplier());
          hitAny = true;
        });

        if (hitAny) {
          this.addHeat(this.isOverheating ? 0 : 3);
          this.spawnHeatEmbers(center.x, center.y, 3, currentRadius);
        }
      }
    });

    return true;
  }

  addHeat(amount) {
    if (this.scene.passiveSystem.current !== "bastiao") return;
    if (this.isOverheating || !amount || amount <= 0) return;

    const player = this.player;
    player.currentHeat = Phaser.Math.Clamp(
      (player.currentHeat || 0) + amount,
      0,
      MAX_HEAT
    );

    if (player.currentHeat >= MAX_HEAT) {
      this.superReady = true;
    }

    this.updateHUD();
  }

  onEnemyKilled() {
    if (this.scene.passiveSystem.current !== "bastiao") return;
    this.addHeat(2);
  }

  activateSuper() {
    if (this.scene.passiveSystem.current !== "bastiao") return false;
    if (!this.superReady || this.isOverheating) return false;

    const scene = this.scene;
    const player = this.player;
    const radius = 230 * (player.getStat ? player.getStat("aoe", 1) : 1);
    const heat = Phaser.Math.Clamp(player.currentHeat || 0, 0, MAX_HEAT);
    const damage = 90 + heat * 0.9;

    this.superReady = false;
    player.currentHeat = MAX_HEAT;
    this.updateHUD();

    const flash = scene.add
      .circle(player.x, player.y, 48, 0xffffff, 0.85)
      .setDepth(999);

    scene.tweens.add({
      targets: flash,
      scale: radius / 24,
      alpha: 0,
      duration: 360,
      ease: "Cubic.Out",
      onComplete: () => flash.destroy()
    });

    const wave = scene.add
      .circle(player.x, player.y, 24, 0xff7722, 0.28)
      .setStrokeStyle(5, 0xffcc66, 0.95)
      .setDepth(998);

    scene.tweens.add({
      targets: wave,
      radius,
      alpha: 0,
      duration: 520,
      ease: "Quad.Out",
      onComplete: () => wave.destroy()
    });

    this.spawnSparks(player.x, player.y, 34, radius);
    scene.cameras.main?.shake(220, 0.012);

    scene.enemies.children.iterate((enemy) => {
      if (!enemy || !enemy.active || enemy.isDead) return;

      const distance = Phaser.Math.Distance.Between(
        enemy.x,
        enemy.y,
        player.x,
        player.y
      );

      if (distance > radius) return;

      if (player.damageSystem?.dealDamageToEnemy) {
        player.damageSystem.dealDamageToEnemy(enemy, damage);
      } else {
        enemy.takeDamage?.(damage);
      }

      if (enemy.body?.velocity) {
        const angle = Phaser.Math.Angle.Between(player.x, player.y, enemy.x, enemy.y);
        scene.physics.velocityFromRotation(angle, 320, enemy.body.velocity);
      }
    });

    this.triggerOverheating();
    return true;
  }

  triggerOverheating() {
    if (this.scene.passiveSystem.current !== "bastiao") return;

    const scene = this.scene;
    const player = this.player;

    this.clearOverheatingVisuals();
    this.isOverheating = true;
    this.overheatEndsAt = scene.time.now + OVERHEAT_DURATION;

    player.tempSpeedBoost = OVERHEAT_SPEED_BOOST;
    player.tempDamageBoost = OVERHEAT_DAMAGE_BOOST;
    player.setTint?.(0xff8844);

    this.overheatingAura = applySafeAdditiveBlend(
      scene,
      scene.add.graphics().setDepth(-0.2)
    );

    this.overheatingCore = applySafeAdditiveBlend(
      scene,
      scene.add.graphics().setDepth(-0.15)
    );

    this.overheatingUpdate = () => {
      if (!this.isOverheating) return;

      const center = this.getPlayerCenter();
      this.drawOverheatingAura(center.x, center.y);
      this.updateHUD();
    };

    scene.events.on("update", this.overheatingUpdate);

    const emberTimer = scene.time.addEvent({
      delay: 180,
      loop: true,
      callback: () => {
        const center = this.getPlayerCenter();
        this.spawnHeatEmbers(center.x, center.y, 3, 70);
      }
    });

    const endEvent = scene.time.delayedCall(OVERHEAT_DURATION, () => {
      this.endOverheating();
    });

    this.tempEvents.push(emberTimer, endEvent);
    this.updateHUD();
  }

  endOverheating() {
    const player = this.player;

    this.tempEvents.forEach((event) => event?.remove?.(false));
    this.tempEvents = [];

    this.isOverheating = false;
    this.superReady = false;
    this.overheatEndsAt = 0;

    player.currentHeat = 0;
    player.tempSpeedBoost = 1;
    player.tempDamageBoost = 1;
    player.clearTint?.();

    this.clearOverheatingVisuals();
    this.updateHUD();
  }

  ensureHUD() {
    const scene = this.scene;
    const barX = scene.hudBarX || 100;
    const barWidth = scene.hudBarWidth || 200;
    const textX = scene.hudTextX || barX + barWidth + 10;
    const fontSize = scene.hudFontSize || 14;

    if (!scene.passiveBarBg) {
      scene.passiveBarBg = scene.add
        .rectangle(barX, 70, barWidth, 10, 0x222222)
        .setOrigin(0)
        .setScrollFactor(0)
        .setDepth(1000);
    }

    if (!scene.passiveBar) {
      scene.passiveBar = scene.add
        .rectangle(barX, 70, 0, 10, 0xff6600)
        .setOrigin(0)
        .setScrollFactor(0)
        .setDepth(1001);
    }

    if (!scene.passiveText) {
      scene.passiveText = scene.add
        .text(textX, 65, "Calor: 0%", {
          fontSize: `${fontSize}px`,
          fill: "#ffffff"
        })
        .setScrollFactor(0)
        .setDepth(1001);
    }

    scene.passiveBarBg
      ?.setFillStyle?.(0x1a120e, 0.9)
      ?.setScrollFactor?.(0)
      ?.setDepth?.(1000);

    scene.passiveBar
      ?.setFillStyle?.(0xff6600, 1)
      ?.setScrollFactor?.(0)
      ?.setDepth?.(1001);

    scene.passiveText
      ?.setScrollFactor?.(0)
      ?.setDepth?.(1001);
  }

  updateHUD() {
    if (this.scene.passiveSystem.current !== "bastiao") return;

    const scene = this.scene;
    const player = this.player;

    this.ensureHUD();

    let percent = Phaser.Math.Clamp((player.currentHeat || 0) / MAX_HEAT, 0, 1);
    let label = `Calor: ${Math.floor(percent * 100)}%`;
    let color = "#ffffff";
    let barColor = 0xff6600;

    if (this.isOverheating) {
      const remaining = Phaser.Math.Clamp(
        this.overheatEndsAt - scene.time.now,
        0,
        OVERHEAT_DURATION
      );

      percent = remaining / OVERHEAT_DURATION;
      label = `Superaquecido: ${Math.ceil(remaining / 1000)}s`;
      color = "#ffdd66";
      barColor = 0xff3300;
    } else if (this.superReady) {
      percent = 1;
      label = "SUPER pronta (SPACE)";
      color = "#ffcc33";
      barColor = 0xffcc33;
    } else if (percent >= 0.75) {
      color = "#ff8844";
      barColor = 0xff8844;
    }

    if (scene.passiveBar) {
      scene.passiveBar.width = (scene.hudBarWidth || 200) * percent;
      scene.passiveBar.setFillStyle?.(barColor, 1);
    }

    scene.passiveText?.setText(label).setColor(color);
  }

  flashHeatVent() {
    const scene = this.scene;
    const center = this.getPlayerCenter();

    const vent = scene.add
      .circle(center.x, center.y - 18, 14, 0xffaa33, 0.45)
      .setDepth(8);

    scene.tweens.add({
      targets: vent,
      y: vent.y - 28,
      alpha: 0,
      scaleX: 2,
      scaleY: 2,
      duration: 260,
      ease: "Cubic.Out",
      onComplete: () => vent.destroy()
    });
  }

  drawHeatAura(x, y, radius) {
    const scene = this.scene;
    const heat = Phaser.Math.Clamp((this.player.currentHeat || 0) / MAX_HEAT, 0, 1);
    const power = this.isOverheating ? 1 : heat;
    const time = scene.time.now;
    const pulse = Math.sin(time * 0.006);
    const outerRadius = radius * (1 + pulse * 0.018);
    const midRadius = radius * 0.67;
    const coreRadius = radius * 0.34;

    this.heatAuraOuter?.clear();
    this.heatAuraMid?.clear();
    this.heatAuraCore?.clear();

    const outerAlpha = visualAlpha(scene, 0.04 + power * 0.035, 1.55, 0.13);
    const midAlpha = visualAlpha(scene, 0.045 + power * 0.045, 1.45, 0.15);
    const coreAlpha = visualAlpha(scene, 0.05 + power * 0.06, 1.35, 0.17);

    this.heatAuraOuter
      ?.fillStyle(0x3a1200, outerAlpha)
      ?.fillCircle(x, y, outerRadius)
      ?.fillStyle(0xff5a00, outerAlpha * 0.55)
      ?.fillCircle(x, y, radius * 0.82);

    this.heatAuraMid
      ?.fillStyle(0xff7a00, midAlpha)
      ?.fillCircle(x, y, midRadius)
      ?.fillStyle(0xffc15a, midAlpha * 0.55)
      ?.fillCircle(x, y, radius * 0.48);

    this.heatAuraCore
      ?.fillStyle(0xffcf5a, coreAlpha)
      ?.fillCircle(x, y, coreRadius * (1 + pulse * 0.04));

    this.strokeHeatRing(this.heatAuraOuter, x, y, radius, 0xffd27a, 0.22 + power * 0.14, 3, 14, time * 0.0011);
    this.strokeHeatRing(this.heatAuraMid, x, y, midRadius, 0xff8a00, 0.24 + power * 0.16, 3, 10, -time * 0.0017);
    this.strokeHeatRing(this.heatAuraCore, x, y, coreRadius, 0xfff0a0, 0.22 + power * 0.16, 2, 7, time * 0.0024);
    this.drawHeatShimmer(this.heatAuraCore, x, y, radius, power, time);
  }

  drawOverheatingAura(x, y) {
    const time = this.scene.time.now;
    const radius = this.getHeatAuraRadius();
    const pulse = Math.sin(time * 0.014);

    this.overheatingAura?.clear();
    this.overheatingCore?.clear();

    this.overheatingAura
      ?.fillStyle(0xff2400, visualAlpha(this.scene, 0.075, 1.4, 0.18))
      ?.fillCircle(x, y, radius * (0.72 + pulse * 0.03));

    this.strokeHeatRing(this.overheatingAura, x, y, radius * 0.75, 0xffdd55, 0.45, 5, 12, time * 0.003);
    this.strokeHeatRing(this.overheatingAura, x, y, radius * 0.5, 0xff4a00, 0.38, 4, 9, -time * 0.0038);

    this.overheatingCore
      ?.fillStyle(0xfff0a0, visualAlpha(this.scene, 0.12, 1.25, 0.22))
      ?.fillCircle(x, y, 38 + pulse * 6);

    this.drawHeatShimmer(this.overheatingCore, x, y, radius * 0.62, 1, time);
  }

  strokeHeatRing(graphics, x, y, radius, color, alpha, width, segments, phase) {
    if (!graphics) return;

    const full = Math.PI * 2;
    graphics.lineStyle(width, color, visualAlpha(this.scene, alpha, 1.2, 0.85));

    for (let i = 0; i < segments; i++) {
      const segmentSize = full / segments;
      const wobble = Math.sin(phase * 3 + i * 1.7) * 0.06;
      const start = phase + i * segmentSize + wobble;
      const end = start + segmentSize * 0.52;

      graphics.beginPath();
      graphics.arc(x, y, radius, start, end, false);
      graphics.strokePath();
    }
  }

  drawHeatShimmer(graphics, x, y, radius, power, time) {
    if (!graphics) return;

    const count = 10;

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.sin(time * 0.0012 + i) * 0.25;
      const distance = radius * (0.2 + (i % 4) * 0.16);
      const startX = x + Math.cos(angle) * distance;
      const startY = y + Math.sin(angle) * distance;
      const height = 16 + power * 18 + (i % 3) * 4;
      const wave = 4 + power * 4;

      graphics.lineStyle(
        2,
        i % 2 ? 0xfff0a0 : 0xff8a00,
        visualAlpha(this.scene, 0.13 + power * 0.1, 1.25, 0.36)
      );
      graphics.beginPath();
      graphics.moveTo(startX, startY);

      for (let step = 1; step <= 4; step++) {
        const pct = step / 4;
        const offset = Math.sin(time * 0.011 + i * 1.9 + step) * wave;
        graphics.lineTo(startX + offset, startY - height * pct);
      }

      graphics.strokePath();
    }
  }

  spawnHeatEmbers(x, y, count, radius) {
    const scene = this.scene;
    const colors = [0xff4a00, 0xff8a00, 0xffd45a, 0xfff0a0];

    for (let i = 0; i < count; i++) {
      const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const distance = Phaser.Math.Between(Math.max(18, radius * 0.2), radius);
      const ember = applySafeAdditiveBlend(
        scene,
        scene.add
          .rectangle(
            x + Math.cos(angle) * distance,
            y + Math.sin(angle) * distance,
            Phaser.Math.Between(2, 4),
            Phaser.Math.Between(5, 9),
            colors[Phaser.Math.Between(0, colors.length - 1)],
            0.74
          )
          .setDepth(-0.1)
      );

      scene.tweens.add({
        targets: ember,
        x: ember.x + Phaser.Math.Between(-10, 10),
        y: ember.y - Phaser.Math.Between(20, 42),
        alpha: 0,
        scaleX: 0.35,
        scaleY: 0.2,
        angle: Phaser.Math.Between(-20, 20),
        duration: Phaser.Math.Between(360, 620),
        ease: "Sine.easeOut",
        onComplete: () => ember.destroy()
      });
    }
  }

  spawnSparks(x, y, count, radius) {
    const scene = this.scene;
    const colors = [0xff3300, 0xff7700, 0xffcc33, 0xffffff];

    for (let i = 0; i < count; i++) {
      const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const distance = Phaser.Math.Between(18, radius);
      const spark = scene.add
        .rectangle(x, y, 4, 4, colors[i % colors.length], 0.95)
        .setDepth(999);

      scene.tweens.add({
        targets: spark,
        x: x + Math.cos(angle) * distance,
        y: y + Math.sin(angle) * distance,
        alpha: 0,
        scaleX: 0.25,
        scaleY: 0.25,
        duration: Phaser.Math.Between(220, 460),
        ease: "Cubic.Out",
        onComplete: () => spark.destroy()
      });
    }
  }

  clearOverheatingVisuals() {
    const scene = this.scene;

    if (this.overheatingUpdate) {
      scene.events.off("update", this.overheatingUpdate);
      this.overheatingUpdate = null;
    }

    if (this.overheatingAura) {
      scene.tweens.killTweensOf(this.overheatingAura);
    }

    if (this.overheatingCore) {
      scene.tweens.killTweensOf(this.overheatingCore);
    }

    this.overheatingAura?.destroy();
    this.overheatingCore?.destroy();
    this.overheatingAura = null;
    this.overheatingCore = null;
  }

  clearHeatAura() {
    const scene = this.scene;

    if (this.heatAuraUpdate) {
      scene.events.off("update", this.heatAuraUpdate);
      this.heatAuraUpdate = null;
    }

    this.heatAuraTick?.remove?.(false);
    this.heatAuraTick = null;

    [this.heatAuraOuter, this.heatAuraMid, this.heatAuraCore].forEach((aura) => {
      if (aura) scene.tweens.killTweensOf(aura);
      aura?.destroy?.();
    });

    this.heatAuraOuter = null;
    this.heatAuraMid = null;
    this.heatAuraCore = null;
    this.nextHeatEmberAt = 0;
  }

  reset() {
    const scene = this.scene;
    const player = this.player;

    if (player.onTakeDamage === this.takeDamageHandler) {
      player.onTakeDamage = null;
    }

    if (player.onAttack === this.attackHandler) {
      player.onAttack = null;
    }

    this.tempEvents.forEach((event) => event?.remove?.(false));
    this.tempEvents = [];

    this.clearOverheatingVisuals();
    this.clearHeatAura();

    player.currentHeat = 0;
    player.tempSpeedBoost = 1;
    player.tempDamageBoost = 1;
    player.clearTint?.();

    this.isOverheating = false;
    this.superReady = false;
    this.overheatEndsAt = 0;
    this.takeDamageHandler = null;
    this.attackHandler = null;

    if (scene.passiveBar) {
      scene.passiveBar.width = 0;
      scene.passiveBar.setFillStyle?.(0xff6600, 1);
    }

    scene.passiveText?.setText("Calor: 0%").setColor("#ffffff");
  }
}
