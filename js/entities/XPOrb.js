import { applySafeAdditiveBlend } from "../systems/RenderCompatibility.js";

export default class XPOrb extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, value = 10) {
    super(scene, x, y, "xp_orb");

    this.scene = scene;
    this.value = value;
    this.collected = false;
    this.isAttracted = false;
    this.floatTimer = Math.random() * Math.PI * 2;
    this._destroyScheduled = false;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setCircle(6);
    this.setTint(0x00ffff);
    this.setAlpha(0.9);
    applySafeAdditiveBlend(scene, this);

    if (this.body) {
      this.body.setAllowGravity(false);
    }
  }

  update(player) {
    if (this._destroyScheduled || !this.active) return;

    this.floatTimer += 0.08;
    this.setScale(0.94 + Math.sin(this.floatTimer) * 0.08);

    const magnet = player?.magnetRadius ?? (player?.pickupRadius ? player.pickupRadius * 100 : undefined);
    if (!player || !magnet) return;

    const dist = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y);

    if (dist <= magnet) {
      this.isAttracted = true;
      this.setAlpha(Phaser.Math.Clamp(this.alpha + 0.02, 0.9, 1));
      this.scene.physics.moveToObject(this, player, 300);

      if (dist <= 18) {
        if (typeof this.scene.handleXPCollect === "function") {
          this.scene.handleXPCollect(player, this);
        } else {
          this.collect();
        }
      }

      return;
    }

    this.isAttracted = false;
    this.setAlpha(0.9);
    if (this.body) this.body.velocity.x *= 0.9;
  }

  collect() {
    if (this._destroyScheduled) return;
    this._destroyScheduled = true;
    this.collected = true;

    if (this.body) {
      this.body.enable = false;
      this.body.checkCollision.none = true;
      this.setVelocity(0, 0);
    }

    this.scene.tweens.killTweensOf(this);
    this.scene.tweens.add({
      targets: this,
      scale: 0,
      alpha: 0,
      duration: 120,
      ease: "Cubic.easeIn",
      onComplete: () => {
        if (this.active) this.destroy();
      }
    });
  }
}
