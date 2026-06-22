export default class PassiveCoveiro {
  constructor(scene, player) {
    this.scene = scene;
    this.player = player;

    this.spaceHandler = null;
    this.aura = null;
    this.auraUpdate = null;
    this.scytheUpdate = null;
    this.tempEvents = [];
    this.tempColliders = [];
    this.activeScythes = [];
    this.zombieTanks = [];
  }

  activate() {
    console.log("☠️ PASSIVA – COVEIRO");

    const player = this.player;
    const scene = this.scene;

    this.reset();

    if (this.scene.passiveSystem.current !== "coveiro") return;

    player.kills = 0;
    player.ascensionCount = 0;
    player.isInAscension = false;
    player.nextAscencionAt = 30;

    this.ensureHUD();
    this.updateHUD();

    this.spaceHandler = () => {
      if (this.scene.passiveSystem.current !== "coveiro") return;

      if (player.kills >= player.nextAscencionAt && !player.isInAscension) {
        this.activateAscension();
      }
    };
    scene.input.keyboard.on("keydown-SPACE", this.spaceHandler);
  }

  onEnemyKilled(enemy) {
    const player = this.player;

    if (this.scene.passiveSystem.current !== "coveiro") return;
    if (player.isInAscension) return;

    player.kills++;
    this.updateHUD();
  }

  reset() {
    const scene = this.scene;

    if (this.spaceHandler) {
      scene.input.keyboard.off("keydown-SPACE", this.spaceHandler);
      this.spaceHandler = null;
    }

    if (this.aura) {
      this.aura.destroy();
      this.aura = null;
    }

    if (this.auraUpdate) {
      scene.events.off("update", this.auraUpdate);
      this.auraUpdate = null;
    }

    if (this.scytheUpdate) {
      scene.events.off("update", this.scytheUpdate);
      this.scytheUpdate = null;
    }

    this.tempColliders.forEach((collider) => {
      try { scene.physics.world.removeCollider(collider); } catch (error) { }
    });
    this.tempColliders = [];

    this.activeScythes.forEach(({ sprite }) => {
      if (sprite?.active) sprite.destroy();
    });
    this.activeScythes = [];

    this.tempEvents.forEach((ev) => ev.remove());
    this.tempEvents = [];

    this.zombieTanks.forEach((z) => {
      if (z.onDeath) z.onDeath();
    });
    this.zombieTanks = [];
  }

  ensureHUD() {
    const scene = this.scene;
    const barX = scene.hudBarX || 100;
    const barWidth = scene.hudBarWidth || 200;
    const textX = scene.hudTextX || barX + barWidth + 10;
    const fontSize = scene.hudFontSize || 14;

    if (!scene.passiveBar) {
      scene.passiveBarBg = scene.add
        .rectangle(barX, 70, barWidth, 10, 0x222222)
        .setOrigin(0);

      scene.passiveBar = scene.add
        .rectangle(barX, 70, 0, 10, 0xaa55ff)
        .setOrigin(0);

      scene.passiveText = scene.add.text(textX, 65, "Ascensão: 0%", {
        fontSize: `${fontSize}px`,
        fill: "#ffffff",
      });
    }
  }

  updateHUD() {
    if (this.scene.passiveSystem.current !== "coveiro") return;

    const player = this.player;
    const scene = this.scene;

    const percent = Math.min(player.kills / player.nextAscencionAt, 1);

    scene.passiveBar.width = (scene.hudBarWidth || 200) * percent;
    scene.passiveText.setText(`Ascensão: ${Math.floor(percent * 100)}%`);

    if (percent >= 1) scene.passiveText.setColor("#aa55ff");
    else scene.passiveText.setColor("#ffffff");
  }

  activateAscension() {
    const player = this.player;
    const scene = this.scene;

    if (this.scene.passiveSystem.current !== "coveiro") return false;
    if (player.isInAscension) return false;
    if ((player.kills ?? 0) < (player.nextAscencionAt ?? 30)) return false;

    player.isInAscension = true;
    player.ascensionCount++;

    const asc = player.ascensionCount;
    const duration = 10000 + asc * 2000;
    const phase = ((asc - 1) % 3) + 1;

    player.tempMaxHp = 40 + asc * 6;
    player.stats?.addFlat?.("maxHP", player.tempMaxHp);
    player.syncStats?.();
    player.currentHP = Math.min(player.maxHP, player.currentHP + player.tempMaxHp);
    player.addSpeedModifier?.("coveiroAscension", 1.12 + asc * 0.015);
    scene.updateHealthBar?.();

    if (phase >= 2) player.foicePoisonMultiplier = 1.5;
    if (phase === 3) this.spawnZombieTank(asc);

    this.releaseAscensionScythes(asc, phase);

    this.aura = scene.add
      .circle(player.x, player.y, 95, 0x8844ff, 0.2)
      .setStrokeStyle(3, 0xbb88ff)
      .setDepth(2);

    this.auraUpdate = () => {
      if (!this.aura) return;
      this.aura.setPosition(player.x, player.y);
    };

    scene.events.on("update", this.auraUpdate);

    const endEvent = scene.time.delayedCall(duration, () => {
      if (this.scene.passiveSystem.current !== "coveiro") return;

      player.isInAscension = false;
      player.kills = 0;
      player.nextAscencionAt += 30;

      player.stats?.addFlat?.("maxHP", -(player.tempMaxHp || 0));
      player.removeSpeedModifier?.("coveiroAscension");
      player.syncStats?.();
      player.foicePoisonMultiplier = 1;
      player.extraVenomBonus = 1;

      if (this.aura) this.aura.destroy();
      this.aura = null;

      scene.events.off("update", this.auraUpdate);
      this.auraUpdate = null;

      this.updateHUD();
    });

    this.tempEvents.push(endEvent);
    return true;
  }

  releaseAscensionScythes(asc, phase) {
    const scene = this.scene;
    const player = this.player;
    const texture = scene.textures.exists("foiceGirando") ? "foiceGirando" : "foiceSprite";
    const scytheCount = Phaser.Math.Clamp(8 + phase * 2 + Math.floor(asc / 3), 10, 16);
    const outboundSpeed = 320 + asc * 8;
    const returnSpeed = 520 + asc * 10;
    const baseDamage = 18 + asc * 3;
    const firstPassHits = new Set();
    const returnHits = new Set();

    if (!scene.enemies || !scene.physics) return;

    const flash = scene.add.circle(player.x, player.y, 46, 0x8844ff, 0.34)
      .setStrokeStyle(3, 0xd6b5ff, 0.9)
      .setDepth(6);
    scene.tweens.add({
      targets: flash,
      scaleX: 4,
      scaleY: 4,
      alpha: 0,
      duration: 420,
      ease: "Cubic.Out",
      onComplete: () => flash.destroy(),
    });

    for (let i = 0; i < scytheCount; i++) {
      const angle = -Math.PI / 2 + (Math.PI * 2 * i) / scytheCount;
      const scythe = scene.add
        .sprite(
          player.x + Math.cos(angle) * 34,
          player.y + Math.sin(angle) * 34,
          texture
        )
        .setDepth(7)
        .setOrigin(0.5)
        .setScale(0.46)
        .setTint(0xc89bff);

      if (texture === "foiceGirando" && scene.anims.exists("foiceGirandoAnim")) {
        scythe.play("foiceGirandoAnim");
      }

      scene.physics.add.existing(scythe);
      scythe.body.setAllowGravity(false);
      scythe.body.setSize?.(30, 30);
      scythe.phase = "out";

      scene.physics.velocityFromRotation(angle, outboundSpeed, scythe.body.velocity);

      const collider = scene.physics.add.overlap(scythe, scene.enemies, (blade, enemy) => {
        if (!blade?.active || !enemy || !enemy.active || enemy.isDead) return;

        if (blade.phase === "out") {
          if (firstPassHits.has(enemy)) return;
          firstPassHits.add(enemy);
          this.applyAscensionScytheHit(enemy, baseDamage, 0xaa55ff);
          return;
        }

        if (firstPassHits.has(enemy) || returnHits.has(enemy)) return;
        returnHits.add(enemy);
        this.applyAscensionScytheHit(enemy, baseDamage * 1.25, 0xff55dd);
      });

      this.tempColliders.push(collider);
      this.activeScythes.push({ sprite: scythe, collider });
    }

    const returnEvent = scene.time.delayedCall(3000, () => {
      this.activeScythes.forEach(({ sprite }) => {
        if (!sprite?.active) return;
        sprite.phase = "return";
        sprite.setTint(0xff7cff);
        sprite.body?.setVelocity?.(0, 0);
      });
    });
    this.tempEvents.push(returnEvent);

    this.scytheUpdate = () => {
      if (!player?.active) return;

      this.activeScythes = this.activeScythes.filter((entry) => {
        const scythe = entry.sprite;
        if (!scythe?.active) return false;

        scythe.rotation += 0.28;

        if (scythe.phase === "return") {
          const angle = Phaser.Math.Angle.Between(scythe.x, scythe.y, player.x, player.y);
          scene.physics.velocityFromRotation(angle, returnSpeed, scythe.body.velocity);

          if (Phaser.Math.Distance.Between(scythe.x, scythe.y, player.x, player.y) <= 34) {
            this.removeScytheEntry(entry);
            return false;
          }
        }

        return true;
      });

      if (this.activeScythes.length === 0 && this.scytheUpdate) {
        scene.events.off("update", this.scytheUpdate);
        this.scytheUpdate = null;
      }
    };

    scene.events.on("update", this.scytheUpdate);
  }

  removeScytheEntry(entry) {
    const scene = this.scene;
    if (entry.collider) {
      try { scene.physics.world.removeCollider(entry.collider); } catch (error) { }
      this.tempColliders = this.tempColliders.filter((collider) => collider !== entry.collider);
    }

    if (entry.sprite?.active) {
      entry.sprite.destroy();
    }
  }

  applyAscensionScytheHit(enemy, damage, color) {
    const scene = this.scene;
    const player = this.player;
    const finalDamage = damage * (player.foicePoisonMultiplier || 1);

    if (player.damageSystem?.dealDamageToEnemy) {
      player.damageSystem.dealDamageToEnemy(enemy, finalDamage);
    } else {
      enemy.takeDamage?.(finalDamage);
    }

    enemy.isMarked = true;
    if (!enemy._origSpeed) enemy._origSpeed = enemy.speed;
    if (enemy.speed) enemy.speed = Math.max(enemy._origSpeed * 0.72, 30);

    scene.time.delayedCall(1200, () => {
      if (enemy?.active && enemy._origSpeed) enemy.speed = enemy._origSpeed;
    });

    const hit = scene.add.circle(enemy.x, enemy.y, 10, color, 0.85).setDepth(8);
    scene.tweens.add({
      targets: hit,
      scaleX: 2.8,
      scaleY: 2.8,
      alpha: 0,
      duration: 220,
      ease: "Cubic.Out",
      onComplete: () => hit.destroy(),
    });
  }

  spawnZombieTank(asc) {
    const scene = this.scene;
    const player = this.player;

    const tier = asc >= 13 ? 3 : asc >= 7 ? 2 : 1;

    const spawnX = player.x + Phaser.Math.Between(-70, 70);
    const spawnY = player.y + Phaser.Math.Between(-70, 70);

    const zombie = scene.physics.add
      .sprite(spawnX, spawnY, "zombie")
      .setScale(1.4 + tier * 0.2)
      .setDepth(3);

    zombie.hp = tier === 1 ? 220 : tier === 2 ? 450 : 320;
    zombie.speed = 50 + tier * 10;
    zombie.corrosionDamage = 120 + tier * 100;
    zombie.corrosionRadius = 120 + tier * 40;

    zombie.tauntEvent = scene.time.addEvent({
      delay: 250,
      loop: true,
      callback: () => {
        if (this.scene.passiveSystem.current !== "coveiro") return;
        scene.enemies.children.each((e) => {
          if (Phaser.Math.Distance.Between(zombie.x, zombie.y, e.x, e.y) <= 260)
            e.target = zombie;
        });
      },
    });

    zombie.moveEvent = scene.time.addEvent({
      delay: 400,
      loop: true,
      callback: () => {
        if (this.scene.passiveSystem.current !== "coveiro") return;

        let nearest = null;
        let dist = Infinity;

        scene.enemies.children.each((e) => {
          const d = Phaser.Math.Distance.Between(zombie.x, zombie.y, e.x, e.y);
          if (d < dist) {
            nearest = e;
            dist = d;
          }
        });

        if (nearest) scene.physics.moveToObject(zombie, nearest, zombie.speed);
        else scene.physics.moveToObject(zombie, player, zombie.speed * 0.6);
      },
    });

    zombie.takeDamage = (dmg) => {
      zombie.hp -= dmg;
      if (zombie.hp <= 0) zombie.onDeath();
    };

    zombie.onDeath = () => {
      if (zombie._dead) return;
      zombie._dead = true;

      zombie.tauntEvent.remove();
      zombie.moveEvent.remove();

      const explosionRadius = zombie.corrosionRadius || 120;
      const explosionDamage = zombie.corrosionDamage || 100;

      // --- 🔥 Explosão 100% VISUAL — agora com Graphics (não empurra ninguém!)
      const explosion = scene.add.graphics();
      explosion.setDepth(5);

      // animação desenhando círculo crescendo
      scene.tweens.add({
        targets: explosion,
        duration: 300,
        onUpdate: (tween) => {
          const radius = 20 + (explosionRadius - 20) * tween.progress;
          explosion.clear();
          explosion.fillStyle(0x8844ff, 0.35);
          explosion.fillCircle(zombie.x, zombie.y, radius);
        },
        onComplete: () => {
          explosion.destroy();
        },
      });

      // --- 🧪 Aplicar veneno igual o da foice
      scene.enemies.children.each((enemy) => {
        if (!enemy || !enemy.active || enemy.isDead) return;

        const dist = Phaser.Math.Distance.Between(
          zombie.x,
          zombie.y,
          enemy.x,
          enemy.y
        );

        if (dist <= explosionRadius) {
          // Marca para veneno
          if (!enemy.corrosionTicks) enemy.corrosionTicks = 0;
          enemy.corrosionTicks += 3; // 3 ticks de veneno forte

          enemy.corrosionDamage = explosionDamage;
          enemy.corrosionSource = "coveiro-zumbi";

          // Caso exista callback do veneno
          if (enemy.applyCorrosion) enemy.applyCorrosion();
        }
      });

      // remover zumbi
      zombie.destroy();
    };

    this.zombieTanks.push(zombie);

    const endEvent = scene.time.delayedCall(8000 + tier * 2000, () =>
      zombie.onDeath()
    );
    this.tempEvents.push(endEvent);
  }
}
