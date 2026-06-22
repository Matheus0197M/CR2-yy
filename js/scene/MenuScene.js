import {
  RANKING_MODES,
  fetchRankings,
  normalizeRankingMode
} from "../systems/RankingService.js?v=modo-infinito-4";
import CoinSystem from "../systems/CoinSystem.js";

const GAME_MODE_OPTIONS = [
  { key: RANKING_MODES.FINITE, label: 'Finito' },
  { key: RANKING_MODES.INFINITE, label: 'Infinito' }
];

const SELECTED_MODE_STORAGE_KEY = 'chaos_selected_game_mode';
const RANKING_TAB_STORAGE_KEY = 'chaos_ranking_mode';

export default class MenuScene extends Phaser.Scene {
  constructor() {
    super({ key: 'MenuScene' });
    this.isStartingRun = false;
    this.scrollY = 0;
    this.maxScrollY = 0;
    this.isScrolling = false;
    this.scrollVelocity = 0;
    this.lastTouchY = 0;
    this.showArrow = true;
  }

  preload() {
    this.load.image('menuBg', 'assets/img/menu-init-1.png');
    this.load.audio('menuMusic', 'assets/music/menu-music1.mp3');
  }

  create() {
    this.isStartingRun = false;

    const width = this.scale.width;
    const height = this.scale.height;
    const isShortLandscape = width >= height && height <= 480;
    const isTinyLandscape = width >= height && height <= 340;
    const isMobile = width < 1100;
    const hasRankingColumn = width >= 1100 && !isShortLandscape;
    const isCompact = isShortLandscape || !hasRankingColumn || height < 760;
    
    // Configurar viewport para scroll
    this.scrollY = 0;
    this.scrollVelocity = 0;
    this.isScrolling = false;

    const titleY = isTinyLandscape ? 24 : isShortLandscape ? 28 : isCompact ? 58 : 86;
    const subtitleY = titleY + 48;
    const shortPanelTop = isTinyLandscape ? 86 : 96;
    const shortPanelWidth = isShortLandscape
      ? Math.min(360, Math.max(300, width - 292))
      : 0;
    const shortPanelAvailableHeight = Math.max(160, height - shortPanelTop - 8);
    const shortPanelHeight = isTinyLandscape
      ? shortPanelAvailableHeight
      : Math.max(210, shortPanelAvailableHeight);
    const classPanelX = isShortLandscape
      ? width - shortPanelWidth / 2 - 16
      : hasRankingColumn ? width * 0.34 : width / 2;
    const classPanelY = isShortLandscape
      ? shortPanelTop + shortPanelHeight / 2
      : hasRankingColumn ? height / 2 + 38 : Math.min(330, height * 0.43);
    const classPanelWidth = isShortLandscape
      ? shortPanelWidth
      : Math.min(hasRankingColumn ? 620 : 760, width - 32);
    const classPanelHeight = isShortLandscape
      ? shortPanelHeight
      : hasRankingColumn ? Math.min(520, height - 210) : Math.min(330, height * 0.46);
    const classButtonWidth = Math.max(240, classPanelWidth - (isShortLandscape ? 24 : 70));
    const classButtonHeight = isTinyLandscape ? 38 : isShortLandscape ? 44 : isCompact ? 66 : 78;
    const classButtonGap = isTinyLandscape ? 44 : isShortLandscape ? 52 : isCompact ? 74 : 88;
    
    this.selectedGameMode = normalizeRankingMode(
      localStorage.getItem(SELECTED_MODE_STORAGE_KEY) || RANKING_MODES.FINITE
    );

    // Carregar configurações de áudio do localStorage
    this.musicOn = localStorage.getItem('musicOn') !== 'false';
    this.soundOn = localStorage.getItem('soundOn') !== 'false';

    // Adicionar música de fundo
    this.music = this.sound.add('menuMusic', { loop: true, volume: 0.5 });
    if (this.musicOn) {
      this.music.play();
    }

    this.bgFar = this.add
      .tileSprite(0, 0, width, height, 'menuBg')
      .setOrigin(0)
      .setScrollFactor(0);

    this.bgNear = this.add
      .tileSprite(0, 0, width, height, 'menuBg')
      .setOrigin(0)
      .setScrollFactor(0)
      .setAlpha(0.35)
      .setDepth(-1);

    this.cameras.main.setBackgroundColor('#080a10');

    if (!isShortLandscape) {
      this.add
        .text(width / 2, titleY, 'CHAOS RUSH', {
          fontSize: `${Math.min(64, Math.max(40, width * 0.09))}px`,
          fill: '#00ffff',
          fontStyle: 'bold',
        })
        .setOrigin(0.5)
        .setDepth(10);
    }

    if (!isShortLandscape) {
      this.add
        .text(width / 2, subtitleY, 'Fractured Realms', {
          fontSize: `${isCompact ? 16 : 20}px`,
          fill: '#cccccc',
        })
        .setOrigin(0.5)
        .setDepth(10);
    }

    // Botões de configuração de áudio
    const buttonWidth = isShortLandscape ? 72 : 120;
    const buttonHeight = isShortLandscape ? 28 : 40;
    const buttonY = isTinyLandscape ? 96 : isShortLandscape ? 82 : 30;
    const mobileActionX = 20;
    const musicButtonX = isShortLandscape ? mobileActionX + buttonWidth / 2 : width - buttonWidth - 10;
    const soundButtonX = isShortLandscape ? mobileActionX + buttonWidth * 1.5 + 8 : width - (buttonWidth * 2) - 20;

    // Botão Música
    this.musicButton = this.add
      .rectangle(musicButtonX, buttonY, buttonWidth, buttonHeight, 0x111122, 0.8)
      .setStrokeStyle(2, 0x00ffff)
      .setInteractive({ useHandCursor: true })
      .setDepth(10);

    this.musicText = this.add
      .text(musicButtonX, buttonY, isShortLandscape ? `MUS ${this.musicOn ? 'ON' : 'OFF'}` : `Musica: ${this.musicOn ? 'ON' : 'OFF'}`, {
        fontSize: `${isShortLandscape ? 10 : 16}px`,
        fill: '#00ffff',
      })
      .setOrigin(0.5)
      .setDepth(11);

    this.musicButton.on('pointerover', () => this.musicButton.setFillStyle(0x00ffff, 0.3));
    this.musicButton.on('pointerout', () => this.musicButton.setFillStyle(0x111122, 0.8));
    this.musicButton.on('pointerdown', () => {
      this.musicOn = !this.musicOn;
      localStorage.setItem('musicOn', this.musicOn);
      this.musicText.setText(isShortLandscape ? `MUS ${this.musicOn ? 'ON' : 'OFF'}` : `Musica: ${this.musicOn ? 'ON' : 'OFF'}`);
      if (this.musicOn) {
        this.music.play();
      } else {
        this.music.stop();
      }
    });

    const shopButtonX = soundButtonX;
    const battlePassButtonX = isShortLandscape ? mobileActionX + buttonWidth * 2.5 + 16 : width - (buttonWidth * 3) - 30;

    this.shopButton = this.add
      .rectangle(shopButtonX, buttonY, buttonWidth, buttonHeight, 0x111122, 0.8)
      .setStrokeStyle(2, 0x00ffff)
      .setInteractive({ useHandCursor: true })
      .setDepth(10);

    this.shopText = this.add
      .text(shopButtonX, buttonY, 'Loja', {
        fontSize: `${isShortLandscape ? 12 : 16}px`,
        fill: '#00ffff',
      })
      .setOrigin(0.5)
      .setDepth(11);

    this.shopButton.on('pointerover', () => this.shopButton.setFillStyle(0x00ffff, 0.3));
    this.shopButton.on('pointerout', () => this.shopButton.setFillStyle(0x111122, 0.8));
    this.shopButton.on('pointerdown', () => {
      this.scene.start('ShopScene');
    });

    this.battlePassButton = this.add
      .rectangle(battlePassButtonX, buttonY, buttonWidth, buttonHeight, 0x111122, 0.8)
      .setStrokeStyle(2, 0x00ffff)
      .setInteractive({ useHandCursor: true })
      .setDepth(10);

    this.battlePassText = this.add
      .text(battlePassButtonX, buttonY, 'Passe', {
        fontSize: `${isShortLandscape ? 12 : 16}px`,
        fill: '#00ffff',
      })
      .setOrigin(0.5)
      .setDepth(11);

    this.battlePassButton.on('pointerover', () => this.battlePassButton.setFillStyle(0x00ffff, 0.3));
    this.battlePassButton.on('pointerout', () => this.battlePassButton.setFillStyle(0x111122, 0.8));
    this.battlePassButton.on('pointerdown', () => {
      this.scene.start('BattlePassScene');
    });

    this.coinSystem = new CoinSystem(this);

    this.coinText = this.add.text(20, isShortLandscape ? 18 : 30, "", {
      fontSize: `${isShortLandscape ? 14 : 18}px`,
      fill: '#ffff7f',
      fontStyle: 'bold',
      stroke: '#000',
      strokeThickness: 3,
    })
      .setOrigin(0, 0)
      .setDepth(10);

    this.claimButton = this.add
      .rectangle(20, isShortLandscape ? 48 : 70, isShortLandscape ? 210 : 200, isShortLandscape ? 32 : 40, 0x111122, 0.9)
      .setOrigin(0, 0)
      .setStrokeStyle(2, 0x00ffff)
      .setInteractive({ useHandCursor: true })
      .setDepth(10);

    this.claimText = this.add
      .text(20 + (isShortLandscape ? 105 : 100), isShortLandscape ? 64 : 90, "Ganhar 150 moedas", {
        fontSize: `${isShortLandscape ? 12 : 16}px`,
        fill: '#00ffff',
      })
      .setOrigin(0.5)
      .setDepth(11);

    this.claimStatusText = this.add.text(isShortLandscape ? 20 : 230, isShortLandscape ? 112 : 80, "", {
      fontSize: `${isShortLandscape ? 11 : 14}px`,
      fill: '#a4ffc4',
      wordWrap: { width: isShortLandscape ? 230 : 240 },
    })
      .setOrigin(0, 0)
      .setDepth(10);

    this.claimButton.on('pointerover', () => this.claimButton.setFillStyle(0x00ffff, 0.3));
    this.claimButton.on('pointerout', () => this.claimButton.setFillStyle(0x111122, 0.9));
    this.claimButton.on('pointerdown', () => {
      const earned = this.coinSystem.claimDailyCoins(150);
      if (earned > 0) {
        this.claimStatusText.setText(`Você ganhou ${earned} moedas! Volte amanhã.`);
      } else {
        this.claimStatusText.setText('Já resgatado hoje. Volte amanhã!');
      }
      this.updateCoinUI();
    });

    this.updateCoinUI();
    this.coinSystem.ready?.then(() => {
      if (this.scene.isActive('MenuScene')) this.updateCoinUI();
    });

    const painel = this.add
      .rectangle(classPanelX, classPanelY, classPanelWidth, classPanelHeight, 0x000000, 0.55)
      .setOrigin(0.5)
      .setStrokeStyle(2, 0x00ffff)
      .setDepth(5);

    const classPanelTop = classPanelY - classPanelHeight / 2;

    this.add
      .text(classPanelX, classPanelTop + (isShortLandscape ? 16 : isCompact ? 17 : 24), 'Pronto pra jogar?', {
        fontSize: `${isShortLandscape ? 15 : isCompact ? 18 : 24}px`,
        fontStyle: 'bold',
        fill: '#ffff00',
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(10);

    this.modeButtons = [];
    const modeSelectorY = classPanelTop + (isTinyLandscape ? 36 : isShortLandscape ? 42 : isCompact ? 48 : 62);
    const modeButtonWidth = Math.min(150, (classButtonWidth - 18) / 2);
    const modeButtonHeight = isTinyLandscape ? 22 : isShortLandscape ? 24 : isCompact ? 30 : 34;
    const modeGap = modeButtonWidth + 12;

    GAME_MODE_OPTIONS.forEach((mode, index) => {
      const x = classPanelX + (index - 0.5) * modeGap;

      const button = this.add
        .rectangle(x, modeSelectorY, modeButtonWidth, modeButtonHeight, 0x111122, 0.78)
        .setStrokeStyle(2, 0x00ffff)
        .setInteractive({ useHandCursor: true })
        .setDepth(7);

      const text = this.add
        .text(x, modeSelectorY, mode.label, {
          fontSize: `${isShortLandscape ? 11 : isCompact ? 13 : 15}px`,
          fill: '#00ffff',
          fontStyle: 'bold',
        })
        .setOrigin(0.5)
        .setDepth(8);

      button.on('pointerover', () => {
        if (this.selectedGameMode !== mode.key) button.setFillStyle(0x00ffff, 0.25);
      });
      button.on('pointerout', () => this.updateModeButtons());
      button.on('pointerdown', () => {
        this.selectedGameMode = mode.key;
        localStorage.setItem(SELECTED_MODE_STORAGE_KEY, mode.key);
        this.updateModeButtons();
      });

      this.modeButtons.push({ key: mode.key, button, text });
    });

    this.updateModeButtons();

    const classes = [
      {
        Key: 'alquimista',
        name: 'A Alquimista Espectral',
        desc: 'Manipula frascos instáveis que causam efeitos aleatórios.\nCarregue sua passiva e acabe com seus inimigos.',
      },
      {
        Key: 'coveiro',
        name: 'O Coveiro Profano',
        desc: 'Profana a terra com a Foice Enferrujada, aplicando Podridão e Lentidão aos inimigos.',
      },
      {
        Key: 'bastiao',
        name: 'Bastião de Engrenagens',
        desc: 'Pilar de Combustao: queima inimigos proximos com uma aura de calor.\nCom 100% de calor, use SPACE para superaquecer.',
        estreia: '',
      },
    ];

    const startY = classPanelTop + (isTinyLandscape ? 70 : isShortLandscape ? 82 : isCompact ? 100 : 136);

    classes.forEach((cls, i) => {
      const btnY = startY + i * classButtonGap;

      const btn = this.add
        .rectangle(classPanelX, btnY, classButtonWidth, classButtonHeight, 0x111122, 0.74)
        .setStrokeStyle(2, 0x00ffff)
        .setInteractive({ useHandCursor: true })
        .setDepth(6);

      this.add
        .text(btn.x, btnY - classButtonHeight * 0.24, cls.name, {
          fontSize: `${isShortLandscape ? 14 : isCompact ? 17 : 22}px`,
          fill: '#00ffff',
          fontStyle: 'bold',
        })
        .setOrigin(0.5)
        .setDepth(7);

      this.add
        .text(btn.x, btnY + classButtonHeight * 0.18, cls.desc, {
          fontSize: `${isShortLandscape ? 10 : isCompact ? 12 : 14}px`,
          fill: '#cccccc',
          align: 'center',
          wordWrap: { width: classButtonWidth - 50 },
        })
        .setOrigin(0.5)
        .setDepth(7);

      btn.on('pointerover', () => btn.setFillStyle(0x00ffff, 0.3));
      btn.on('pointerout', () => btn.setFillStyle(0x111122, 0.7));
      btn.on('pointerdown', () => this.startRunWithLoading(cls.Key));

      if (cls.estreia) {
        this.add
          .text(btn.x - classButtonWidth / 2 + 14, btnY - classButtonHeight / 2 + 8, cls.estreia, {
            fontSize: `${isCompact ? 13 : 16}px`,
            fill: '#ffff00',
            fontStyle: 'bold',
          })
          .setOrigin(0)
          .setDepth(7);
      }
    });

    if (!isTinyLandscape) {
      this.add
        .text(classPanelX, classPanelY + classPanelHeight / 2 - 28, 'Pressione uma classe para começar!', {
          fontSize: `${isShortLandscape ? 13 : isCompact ? 18 : 20}px`,
          fill: '#FFF700',
        })
        .setOrigin(0.5)
        .setDepth(7);
    }

    // Criar ranking: abaixo do menu em mobile, ao lado em desktop
    if (!hasRankingColumn && isMobile) {
      this.createScrollableRankingPanel(width, height, {
        isCompact,
        isTinyLandscape,
        isShortLandscape,
      });
      this.createScrollIndicator(width, height);
    } else if (!isShortLandscape) {
      this.createRankingPanel(width, height, {
        hasRankingColumn,
        classPanelY,
        classPanelHeight,
        isCompact,
      });
    }

    this.menuLayoutSize = { width, height };
    this.scale.on('resize', this.resize, this);
    this.setupScrollInput();

    this.events.once('shutdown', () => {
      this.scale.off('resize', this.resize, this);
      this.resizeRestartEvent?.remove(false);
      this.resizeRestartEvent = null;
    });
  }

  createScrollIndicator(width, height) {
    const arrowX = width / 2;
    const arrowY = height - 40;

    this.scrollArrow = this.add.text(arrowX, arrowY, '↓', {
      fontSize: '32px',
      fill: '#00ffff',
      fontStyle: 'bold',
    })
      .setOrigin(0.5)
      .setDepth(15);

    this.tweens.add({
      targets: this.scrollArrow,
      y: arrowY + 8,
      duration: 600,
      ease: 'Sine.inOut',
      yoyo: true,
      repeat: -1,
    });
  }

  createScrollableRankingPanel(width, height, layout) {
    const { isCompact, isTinyLandscape } = layout;
    const panelWidth = Math.min(760, width - 32);
    const panelHeight = Math.max(250, height * 0.45);
    const panelX = width / 2;
    const panelY = height + panelHeight / 2 + 60;

    const bgPanel = this.add
      .rectangle(panelX, panelY, panelWidth, panelHeight, 0x000000, 0.64)
      .setOrigin(0.5)
      .setStrokeStyle(2, 0xfff700)
      .setDepth(8);

    this.add.text(panelX, panelY - panelHeight / 2 + 30, 'RANKING', {
      fontSize: `${isCompact ? 20 : 26}px`,
      fill: '#fff700',
      fontStyle: 'bold',
    })
      .setOrigin(0.5)
      .setDepth(9);

    this.rankingMode = normalizeRankingMode(
      localStorage.getItem(RANKING_TAB_STORAGE_KEY) || RANKING_MODES.FINITE
    );
    this.rankingRows = [];
    this.rankingTabs = [];
    this.rankingPanelInfo = {
      panelX,
      panelY,
      panelWidth,
      panelHeight,
      isCompact,
      isScrollable: true
    };

    const tabY = panelY - panelHeight / 2 + (isCompact ? 56 : 68);
    const tabWidth = Math.min(132, (panelWidth - 54) / 2);
    const tabHeight = isCompact ? 26 : 30;
    const tabGap = tabWidth + 10;

    GAME_MODE_OPTIONS.forEach((mode, index) => {
      const x = panelX + (index - 0.5) * tabGap;

      const button = this.add
        .rectangle(x, tabY, tabWidth, tabHeight, 0x111122, 0.8)
        .setStrokeStyle(2, 0x00ffff)
        .setInteractive({ useHandCursor: true })
        .setDepth(9);

      const text = this.add
        .text(x, tabY, mode.label, {
          fontSize: `${isCompact ? 12 : 14}px`,
          fill: '#00ffff',
          fontStyle: 'bold',
        })
        .setOrigin(0.5)
        .setDepth(10);

      button.on('pointerover', () => {
        if (this.rankingMode !== mode.key) button.setFillStyle(0x00ffff, 0.24);
      });
      button.on('pointerout', () => this.updateRankingTabs());
      button.on('pointerdown', () => this.setRankingMode(mode.key));

      this.rankingTabs.push({ key: mode.key, button, text });
    });

    this.updateRankingTabs();

    const headerY = panelY - panelHeight / 2 + (isCompact ? 84 : 106);
    
    this.add.text(panelX - panelWidth * 0.42, headerY, '#', {
      fontSize: `${isCompact ? 12 : 14}px`,
      fill: '#00ffff',
      fontStyle: 'bold',
    }).setDepth(9);

    this.add.text(panelX - panelWidth * 0.32, headerY, 'Jogador', {
      fontSize: `${isCompact ? 12 : 14}px`,
      fill: '#00ffff',
      fontStyle: 'bold',
    }).setDepth(9);

    this.add.text(panelX + panelWidth * 0.12, headerY, 'Pontos', {
      fontSize: `${isCompact ? 12 : 14}px`,
      fill: '#00ffff',
      fontStyle: 'bold',
    }).setOrigin(0.5, 0).setDepth(9);

    this.add.text(panelX + panelWidth * 0.32, headerY, 'Lv', {
      fontSize: `${isCompact ? 12 : 14}px`,
      fill: '#00ffff',
      fontStyle: 'bold',
    }).setOrigin(0.5, 0).setDepth(9);

    this.loadRankingRows();
    this.maxScrollY = panelHeight * 0.5;
  }

  createRankingPanel(width, height, layout) {
    const { hasRankingColumn, classPanelY, classPanelHeight, isCompact } = layout;
    const panelWidth = hasRankingColumn ? Math.min(380, width * 0.29) : Math.min(760, width - 32);
    const bottomSpace = height - (classPanelY + classPanelHeight / 2) - 58;
    const panelHeight = hasRankingColumn ? classPanelHeight : Math.max(175, Math.min(235, bottomSpace));
    const panelX = hasRankingColumn ? width * 0.78 : width / 2;
    const panelY = hasRankingColumn
      ? classPanelY
      : Math.min(height - panelHeight / 2 - 14, classPanelY + classPanelHeight / 2 + 48 + panelHeight / 2);

    this.add
      .rectangle(panelX, panelY, panelWidth, panelHeight, 0x000000, 0.64)
      .setOrigin(0.5)
      .setStrokeStyle(2, 0xfff700)
      .setDepth(8);

    this.add.text(panelX, panelY - panelHeight / 2 + 30, 'RANKING', {
      fontSize: `${isCompact ? 20 : 26}px`,
      fill: '#fff700',
      fontStyle: 'bold',
    })
      .setOrigin(0.5)
      .setDepth(9);

    this.rankingMode = normalizeRankingMode(
      localStorage.getItem(RANKING_TAB_STORAGE_KEY) || RANKING_MODES.FINITE
    );
    this.rankingRows = [];
    this.rankingTabs = [];
    this.rankingPanelInfo = {
      panelX,
      panelY,
      panelWidth,
      panelHeight,
      isCompact,
      isScrollable: false
    };

    const tabY = panelY - panelHeight / 2 + (isCompact ? 56 : 68);
    const tabWidth = Math.min(132, (panelWidth - 54) / 2);
    const tabHeight = isCompact ? 26 : 30;
    const tabGap = tabWidth + 10;

    GAME_MODE_OPTIONS.forEach((mode, index) => {
      const x = panelX + (index - 0.5) * tabGap;

      const button = this.add
        .rectangle(x, tabY, tabWidth, tabHeight, 0x111122, 0.8)
        .setStrokeStyle(2, 0x00ffff)
        .setInteractive({ useHandCursor: true })
        .setDepth(9);

      const text = this.add
        .text(x, tabY, mode.label, {
          fontSize: `${isCompact ? 12 : 14}px`,
          fill: '#00ffff',
          fontStyle: 'bold',
        })
        .setOrigin(0.5)
        .setDepth(10);

      button.on('pointerover', () => {
        if (this.rankingMode !== mode.key) button.setFillStyle(0x00ffff, 0.24);
      });
      button.on('pointerout', () => this.updateRankingTabs());
      button.on('pointerdown', () => this.setRankingMode(mode.key));

      this.rankingTabs.push({ key: mode.key, button, text });
    });

    this.updateRankingTabs();

    const headerY = panelY - panelHeight / 2 + (isCompact ? 84 : 106);
    this.add.text(panelX - panelWidth * 0.42, headerY, '#', {
      fontSize: `${isCompact ? 12 : 14}px`,
      fill: '#00ffff',
      fontStyle: 'bold',
    }).setDepth(9);

    this.add.text(panelX - panelWidth * 0.32, headerY, 'Jogador', {
      fontSize: `${isCompact ? 12 : 14}px`,
      fill: '#00ffff',
      fontStyle: 'bold',
    }).setDepth(9);

    this.add.text(panelX + panelWidth * 0.12, headerY, 'Pontos', {
      fontSize: `${isCompact ? 12 : 14}px`,
      fill: '#00ffff',
      fontStyle: 'bold',
    }).setOrigin(0.5, 0).setDepth(9);

    this.add.text(panelX + panelWidth * 0.32, headerY, 'Lv', {
      fontSize: `${isCompact ? 12 : 14}px`,
      fill: '#00ffff',
      fontStyle: 'bold',
    }).setOrigin(0.5, 0).setDepth(9);

    this.loadRankingRows();
  }

  setupScrollInput() {
    this.input.on('pointerdown', (pointer) => {
      this.lastTouchY = pointer.y;
      this.isScrolling = true;
      this.scrollVelocity = 0;
    });

    this.input.on('pointermove', (pointer) => {
      if (!this.isScrolling) return;

      const delta = pointer.y - this.lastTouchY;
      this.scrollY -= delta * 0.8;

      this.scrollY = Math.max(0, Math.min(this.scrollY, this.maxScrollY));

      this.lastTouchY = pointer.y;
      this.scrollVelocity = delta;

      if (this.scrollY > 20 && this.showArrow) {
        this.showArrow = false;
        if (this.scrollArrow) {
          this.tweens.add({
            targets: this.scrollArrow,
            alpha: 0,
            duration: 300,
            ease: 'Power2.out'
          });
        }
      }
    });

    this.input.on('pointerup', () => {
      this.isScrolling = false;
    });
  }

  updateModeButtons() {
    this.modeButtons?.forEach(({ key, button, text }) => {
      const isActive = key === this.selectedGameMode;

      button
        .setFillStyle(isActive ? 0x00ffff : 0x111122, isActive ? 0.24 : 0.78)
        .setStrokeStyle(2, isActive ? 0xfff700 : 0x00ffff);

      text.setColor(isActive ? '#fff700' : '#00ffff');
    });
  }

  startRunWithLoading(selectedClassKey) {
    if (this.isStartingRun) return;
    this.isStartingRun = true;

    this.scene.start('LoadingScene', {
      selectedClassKey,
      selectedGameMode: this.selectedGameMode
    });
  }

  updateRankingTabs() {
    this.rankingTabs?.forEach(({ key, button, text }) => {
      const isActive = key === this.rankingMode;

      button
        .setFillStyle(isActive ? 0xfff700 : 0x111122, isActive ? 0.22 : 0.8)
        .setStrokeStyle(2, isActive ? 0xfff700 : 0x00ffff);

      text.setColor(isActive ? '#fff700' : '#00ffff');
    });
  }

  setRankingMode(mode) {
    const nextMode = normalizeRankingMode(mode);
    if (this.rankingMode === nextMode) return;

    this.rankingMode = nextMode;
    localStorage.setItem(RANKING_TAB_STORAGE_KEY, nextMode);
    this.updateRankingTabs();
    this.loadRankingRows();
  }

  clearRankingRows() {
    this.rankingRows?.forEach((row) => row?.destroy?.());
    this.rankingRows = [];

    this.rankingStatusText?.destroy?.();
    this.rankingStatusText = null;
  }

  async loadRankingRows() {
    if (!this.rankingPanelInfo) return;

    const { panelX, panelY, panelWidth, panelHeight, isCompact } = this.rankingPanelInfo;
    const mode = normalizeRankingMode(this.rankingMode);
    const loadId = (this.rankingLoadId || 0) + 1;
    this.rankingLoadId = loadId;

    this.clearRankingRows();

    this.rankingStatusText = this.add.text(panelX, panelY, 'Carregando ranking...', {
      fontSize: `${isCompact ? 13 : 16}px`,
      fill: '#cccccc',
      align: 'center',
      wordWrap: { width: panelWidth - 40 },
    })
      .setOrigin(0.5)
      .setDepth(9);

    const rows = await fetchRankings(isCompact ? 5 : 10, mode);

    if (loadId !== this.rankingLoadId) return;

    this.rankingStatusText?.destroy();
    this.rankingStatusText = null;

    if (!rows.length) {
      this.rankingStatusText = this.add.text(panelX, panelY, 'Nenhuma pontuacao registrada ainda.', {
        fontSize: `${isCompact ? 13 : 16}px`,
        fill: '#cccccc',
        align: 'center',
        wordWrap: { width: panelWidth - 40 },
      })
        .setOrigin(0.5)
        .setDepth(9);
      return;
    }

    const startY = panelY - panelHeight / 2 + (isCompact ? 110 : 138);
    const availableRowSpace = Math.max(32, panelHeight - (isCompact ? 124 : 156));
    const rowGap = Math.min(isCompact ? 24 : 32, availableRowSpace / rows.length);

    rows.forEach((row, index) => {
      const y = startY + index * rowGap;
      const name = String(row.nome).slice(0, isCompact ? 12 : 14);
      const fontSize = `${isCompact ? 12 : 14}px`;

      const positionText = this.add.text(panelX - panelWidth * 0.42, y, `${row.position}`, {
        fontSize,
        fill: '#ffffff',
      }).setDepth(9);

      const nameText = this.add.text(panelX - panelWidth * 0.32, y, name, {
        fontSize,
        fill: '#ffffff',
      }).setDepth(9);

      const scoreText = this.add.text(panelX + panelWidth * 0.12, y, `${row.maxPontuacao}`, {
        fontSize,
        fill: '#fff700',
      }).setOrigin(0.5, 0).setDepth(9);

      const levelText = this.add.text(panelX + panelWidth * 0.34, y, `${row.maxLevel}`, {
        fontSize,
        fill: '#00ffff',
      }).setOrigin(0.5, 0).setDepth(9);

      this.rankingRows.push(positionText, nameText, scoreText, levelText);
    });
  }

  resize(gameSize) {
    const { width, height } = gameSize;
    this.bgFar.setSize(width, height);
    this.bgNear.setSize(width, height);

    const previousWidth = this.menuLayoutSize?.width || width;
    const previousHeight = this.menuLayoutSize?.height || height;
    const changedEnough = Math.abs(width - previousWidth) > 16 || Math.abs(height - previousHeight) > 16;
    if (!changedEnough) return;

    this.resizeRestartEvent?.remove(false);
    this.resizeRestartEvent = this.time.delayedCall(120, () => {
      if (this.scene.isActive('MenuScene')) {
        this.scene.restart();
      }
    });
  }

  updateCoinUI() {
    const state = this.coinSystem.getState();
    this.coinText.setText(`Moedas: ${state.coinBalance}`);
    if (this.coinSystem.hasClaimedToday()) {
      this.claimText.setText('Resgatado hoje');
      this.claimButton.disableInteractive?.();
      this.claimButton.setFillStyle(0x222222, 0.9);
    } else {
      this.claimText.setText('Ganhar 150 moedas');
      this.claimButton.setInteractive({ useHandCursor: true });
      this.claimButton.setFillStyle(0x111122, 0.9);
    }
  }

  update(time, delta) {
    const speedFar = 0.03 * delta;
    const speedNear = 0.08 * delta;

    this.bgFar.tilePositionX += speedFar;
    this.bgNear.tilePositionX -= speedNear;

    if (!this.isScrolling && Math.abs(this.scrollVelocity) > 0.1) {
      this.scrollVelocity *= 0.95;
      this.scrollY -= this.scrollVelocity * 0.5;
      this.scrollY = Math.max(0, Math.min(this.scrollY, this.maxScrollY));
    }
  }
}
