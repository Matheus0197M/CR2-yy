import { ensureGeneratedTextures, preloadRunAssets } from "../systems/GameAssetLoader.js";

const CLASS_NAMES = {
  alquimista: "Alquimista",
  coveiro: "Coveiro",
  bastiao: "Bastiao"
};

export default class LoadingScene extends Phaser.Scene {
  constructor() {
    super({ key: "LoadingScene" });
  }

  init(data) {
    this.nextSceneData = data ?? {};
    this.startedAt = 0;
  }

  preload() {
    this.startedAt = this.time.now;
    this.createLoadingUI();
    ensureGeneratedTextures(this);
    preloadRunAssets(this);

    this.load.on("progress", (value) => {
      this.updateProgress(value);
    });

    this.load.on("complete", () => {
      this.updateProgress(1);
    });
  }

  create() {
    this.updateProgress(1);

    const elapsed = this.time.now - this.startedAt;
    const wait = Math.max(180, 420 - elapsed);

    this.time.delayedCall(wait, () => {
      this.scene.start("MainScene", this.nextSceneData);
    });
  }

  createLoadingUI() {
    const width = this.scale.width;
    const height = this.scale.height;
    const className = CLASS_NAMES[this.nextSceneData.selectedClassKey] ?? "Heroi";
    const barWidth = Math.min(520, width - 72);
    const barHeight = 16;
    const barX = width / 2 - barWidth / 2;
    const barY = height / 2 + 54;

    this.cameras.main.setBackgroundColor("#070b12");

    if (this.textures.exists("menuBg")) {
      this.add
        .tileSprite(0, 0, width, height, "menuBg")
        .setOrigin(0)
        .setAlpha(0.28);
    }

    this.add.rectangle(width / 2, height / 2, width, height, 0x050811, 0.72);

    this.add.text(width / 2, height / 2 - 78, "CHAOS RUSH", {
      fontSize: `${Math.min(46, Math.max(30, width * 0.07))}px`,
      fill: "#00ffff",
      fontStyle: "bold",
      stroke: "#000000",
      strokeThickness: 5,
    }).setOrigin(0.5);

    this.add.text(width / 2, height / 2 - 24, `Preparando ${className}...`, {
      fontSize: `${Math.min(22, Math.max(16, width * 0.035))}px`,
      fill: "#ffffff",
      fontStyle: "bold",
    }).setOrigin(0.5);

    this.add.rectangle(width / 2, barY + barHeight / 2, barWidth, barHeight, 0x0b1a2a, 0.98)
      .setStrokeStyle(2, 0x00ffff);

    this.progressFill = this.add.rectangle(barX, barY + barHeight / 2, 2, barHeight - 4, 0x00ffff, 1)
      .setOrigin(0, 0.5);
    this.progressBarWidth = barWidth - 4;

    this.progressText = this.add.text(width / 2, barY + 38, "0%", {
      fontSize: "16px",
      fill: "#fff700",
      fontStyle: "bold",
    }).setOrigin(0.5);

    this.tweens.add({
      targets: this.progressText,
      alpha: 0.55,
      duration: 420,
      yoyo: true,
      repeat: -1,
    });
  }

  updateProgress(value) {
    const progress = Phaser.Math.Clamp(value, 0, 1);
    this.progressFill?.setDisplaySize(Math.max(2, this.progressBarWidth * progress), this.progressFill.height);
    this.progressText?.setText(`${Math.round(progress * 100)}%`);
  }
}
