import BattlePassSystem from "../systems/BattlePassSystem.js";

export default class BattlePassScene extends Phaser.Scene {
  constructor() {
    super({ key: "BattlePassScene" });
  }

  create() {
    this.battlePass = new BattlePassSystem(this);
    this.cameras.main.setBackgroundColor("#08111f");

    const width = this.scale.width;
    const height = this.scale.height;
    const isShortLandscape = width >= height && height <= 480;

    this.add
      .text(width / 2, isShortLandscape ? 24 : 40, "PASSE DE BATALHA", {
        fontSize: `${isShortLandscape ? 20 : 38}px`,
        fill: "#ffdd44",
        fontStyle: "bold",
        stroke: "#000",
        strokeThickness: 6,
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, 84, "Complete missões e desbloqueie recompensas épicas.", {
        fontSize: "16px",
        fill: "#ffffff",
        align: "center",
      })
      .setOrigin(0.5)
      .setVisible(!isShortLandscape);

    const backButton = this.add
      .text(width - 20, 20, "VOLTAR", {
        fontSize: "18px",
        fill: "#00ffff",
        fontStyle: "bold",
        stroke: "#000",
        strokeThickness: 4,
      })
      .setOrigin(1, 0)
      .setInteractive({ useHandCursor: true });

    backButton.on("pointerdown", () => {
      this.scene.start("MenuScene");
    });

    this.createTopSummary(width, height, isShortLandscape);
    this.createMissionsPanel(width, height, isShortLandscape);
    this.createRewardsTrack(width, height, isShortLandscape);
    this.refreshUI();
    this.battlePass.ready?.then(() => {
      if (this.scene.isActive("BattlePassScene")) this.refreshUI();
    });

    this.events.on("wake", this.refreshUI, this);
    this.refreshTimer = this.time.addEvent({
      delay: 1000,
      callback: this.refreshUI,
      callbackScope: this,
      loop: true,
    });

    this.events.once("shutdown", () => {
      this.refreshTimer?.remove(false);
    });
  }

  createTopSummary(width, height, isShortLandscape = false) {
    const summaryWidth = width - (isShortLandscape ? 32 : 80);
    const summaryHeight = isShortLandscape ? 58 : 160;
    const x = isShortLandscape ? 16 : 40;
    const y = isShortLandscape ? 44 : 110;

    const bg = this.add.rectangle(x + summaryWidth / 2, y + summaryHeight / 2, summaryWidth, summaryHeight, 0x0c1b2d, 0.95);
    bg.setStrokeStyle(2, 0x00ffff);

    this.levelText = this.add.text(x + 16, y + 18, "", {
      fontSize: `${isShortLandscape ? 13 : 24}px`,
      fill: "#ffffff",
      fontStyle: "bold",
    });

    this.coinText = this.add.text(x + (isShortLandscape ? summaryWidth * 0.34 : 16), y + (isShortLandscape ? 18 : 50), "", {
      fontSize: `${isShortLandscape ? 12 : 18}px`,
      fill: "#ffdd55",
      fontStyle: "bold",
    });

    this.currentRewardText = this.add.text(x + (isShortLandscape ? summaryWidth * 0.56 : 16), y + (isShortLandscape ? 14 : 82), "", {
      fontSize: `${isShortLandscape ? 10 : 16}px`,
      fill: "#d4d4ff",
    });

    this.nextRewardText = this.add.text(x + 16, y + (isShortLandscape ? 38 : 108), "", {
      fontSize: `${isShortLandscape ? 11 : 16}px`,
      fill: "#a3f2ff",
    });

    const progressY = y + (isShortLandscape ? 46 : 136);
    this.progressBarBg = this.add.rectangle(x + 16, progressY, summaryWidth - 32, isShortLandscape ? 10 : 18, 0x11243c).setOrigin(0, 0.5);
    this.progressBarFill = this.add.rectangle(x + 16, progressY, 10, isShortLandscape ? 10 : 18, 0x00ccff).setOrigin(0, 0.5);

    this.progressText = this.add.text(x + summaryWidth - 20, progressY, "", {
      fontSize: `${isShortLandscape ? 10 : 14}px`,
      fill: "#ffffff",
    }).setOrigin(1, 0.5);
  }

  createMissionsPanel(width, height, isShortLandscape = false) {
    const panelWidth = isShortLandscape ? Math.max(250, width * 0.42) : Math.min(520, width * 0.44);
    const panelHeight = isShortLandscape ? Math.max(120, height - 118) : Math.max(150, height - 310);
    const x = isShortLandscape ? 16 : 40;
    const y = isShortLandscape ? 108 : 290;

    const bg = this.add.rectangle(x + panelWidth / 2, y + panelHeight / 2, panelWidth, panelHeight, 0x0a162d, 0.95);
    bg.setStrokeStyle(2, 0x00ffff);

    this.missionsTitle = this.add.text(x + 20, y + 20, "Missões Diárias", {
      fontSize: isShortLandscape ? "14px" : "20px",
      fill: "#ffffff",
      fontStyle: "bold",
    });

    this.missionsText = this.add.text(x + 20, y + 52, "", {
      fontSize: isShortLandscape ? "10px" : "15px",
      fill: "#d4d4ff",
      wordWrap: { width: panelWidth - 40 },
      lineSpacing: 4,
    });

    this.missionsPanel = this.add.container(0, 0, [bg, this.missionsTitle, this.missionsText]);
  }

  createRewardsTrack(width, height, isShortLandscape = false) {
    const missionsWidth = Math.max(250, width * 0.42);
    const panelWidth = isShortLandscape ? Math.max(260, width - missionsWidth - 48) : Math.min(680, width * 0.52);
    const panelHeight = isShortLandscape ? Math.max(120, height - 118) : Math.max(150, height - 260);
    const x = isShortLandscape ? width - panelWidth - 16 : width - panelWidth - 40;
    const y = isShortLandscape ? 108 : 150;

    const bg = this.add.rectangle(x + panelWidth / 2, y + panelHeight / 2, panelWidth, panelHeight, 0x0a162d, 0.95);
    bg.setStrokeStyle(2, 0x00ffff);

    this.trackTitle = this.add.text(x + 20, y + 20, "Linha de Recompensas", {
      fontSize: isShortLandscape ? "14px" : "20px",
      fill: "#ffffff",
      fontStyle: "bold",
    });

    this.trackHint = this.add.text(x + 20, y + 46, "Veja os próximos níveis e ganhe cosméticos.", {
      fontSize: isShortLandscape ? "10px" : "14px",
      fill: "#a4f5f0",
    });

    const trackX = x + 20;
    const trackY = y + (isShortLandscape ? 52 : 80);
    const trackWidth = panelWidth - 40;
    const trackHeight = panelHeight - (isShortLandscape ? 64 : 110);

    const maskShape = this.add.graphics();
    maskShape.fillStyle(0xffffff, 1);
    maskShape.fillRect(trackX, trackY, trackWidth, trackHeight);
    const mask = maskShape.createGeometryMask();

    this.trackContainer = this.add.container(trackX, trackY).setMask(mask);
    this.trackContainer.setScrollFactor(0);
    this.trackContainer.setSize(trackWidth, trackHeight);
    this.trackContainer.update = () => {};
    this.trackPanel = { x: trackX, y: trackY, width: trackWidth, height: trackHeight };

    this.add.existing(this.trackContainer);
  }

  refreshUI() {
    const state = this.battlePass.getState();
    const nextXp = state.nextLevelXp;
    const percent = nextXp > 0 ? Math.round((state.passXp / nextXp) * 100) : 100;

    this.levelText.setText(`Nível do Passe: ${state.level}`);
    this.coinText.setText(`Moedas: ${state.coinBalance}`);
    this.currentRewardText.setText(`Recompensa atual: ${this.battlePass.getLevelReward(state.level)?.title || "Sem recompensa"}`);
    this.nextRewardText.setText(
      nextXp > 0
        ? `Próxima recompensa: ${this.battlePass.getLevelReward(state.level + 1)?.title || "N/A"}`
        : "Passe completo!"
    );
    this.progressBarFill.width = Phaser.Math.Clamp((this.progressBarBg.width - 4) * (percent / 100), 8, this.progressBarBg.width - 4);
    this.progressText.setText(`${percent}%`);

    const missions = state.dailyMissions.map((mission, index) => {
      const status = mission.complete ? "COMPLETA" : `${mission.progress}/${mission.target}`;
      return `• ${mission.description} — ${status}`;
    });

    this.missionsText.setText(missions.join("\n\n"));
    this.renderRewardsTrack(state.level, state.rewardsUnlocked);
  }

  renderRewardsTrack(currentLevel, unlockedLevels) {
    this.trackContainer.removeAll(true);

    const visibleRewards = this.getVisibleTrackRewards(currentLevel);
    const itemWidth = 120;
    const itemHeight = 120;
    const spacing = 18;
    const startX = 0;
    const startY = 0;

    visibleRewards.forEach((reward, index) => {
      const x = startX + index * (itemWidth + spacing);
      const isCurrent = reward.level === currentLevel;
      const isUnlocked = unlockedLevels.includes(reward.level);

      const card = this.add.rectangle(x + itemWidth / 2, startY + itemHeight / 2, itemWidth, itemHeight, isCurrent ? 0x1f4b99 : 0x11263a, 0.98);
      card.setStrokeStyle(isCurrent ? 3 : 2, isCurrent ? 0xffd400 : 0x00d8ff);

      const levelTag = this.add.text(x + 12, startY + 12, `N${reward.level}`, {
        fontSize: "14px",
        fill: isCurrent ? "#fff8b0" : "#a4e7ff",
        fontStyle: "bold",
      }).setOrigin(0, 0);

      const title = this.add.text(x + itemWidth / 2, startY + 40, reward.title, {
        fontSize: "12px",
        fill: "#ffffff",
        align: "center",
        wordWrap: { width: itemWidth - 14 },
      }).setOrigin(0.5, 0);

      const typeText = this.add.text(x + itemWidth / 2, startY + 88, reward.type.toUpperCase(), {
        fontSize: "12px",
        fill: isUnlocked ? "#6eff8f" : "#ffb5b5",
        fontStyle: "bold",
      }).setOrigin(0.5, 0.5);

      const statusText = this.add.text(x + itemWidth / 2, startY + 106, isUnlocked ? "DESBLOQUEADO" : isCurrent ? "ATUAL" : "BLOQUEADO", {
        fontSize: "10px",
        fill: isUnlocked ? "#b8ff9b" : "#c3c3ff",
      }).setOrigin(0.5, 0.5);

      this.trackContainer.add([card, levelTag, title, typeText, statusText]);
    });
  }

  getVisibleTrackRewards(currentLevel) {
    const allRewards = this.battlePass.getRewards();
    const currentIndex = allRewards.findIndex((reward) => reward.level === currentLevel);
    const visibleCount = 8;

    if (currentIndex < 0) {
      return allRewards.slice(0, visibleCount);
    }

    const half = Math.floor(visibleCount / 2);
    let start = Math.max(0, currentIndex - half);
    let end = start + visibleCount;

    if (end > allRewards.length) {
      end = allRewards.length;
      start = Math.max(0, end - visibleCount);
    }

    return allRewards.slice(start, end);
  }
}
