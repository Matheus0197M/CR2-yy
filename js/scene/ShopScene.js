import ShopSystem from "../systems/ShopSystem.js";
import { SKIN_ITEMS } from "../systems/SkinCatalog.js";

const CATEGORY_LABELS = {
  all: "TODOS OS ITENS",
  inventory: "INVENTARIO",
  skin: "SKINS",
  consumivel: "CONSUMIVEIS",
  powerup: "POWER-UPS",
  cosmetico: "COSMETICOS",
};

export default class ShopScene extends Phaser.Scene {
  constructor() {
    super({ key: "ShopScene" });
    this.selectedCategory = "all";
    this.categoryButtons = [];
  }

  preload() {
    SKIN_ITEMS.forEach((skin) => {
      if (this.textures.exists(skin.texture)) return;

      this.load.spritesheet(skin.texture, skin.asset, {
        frameWidth: skin.frameWidth,
        frameHeight: skin.frameHeight,
        endFrame: skin.endFrame,
      });
    });
  }

  create() {
    this.resetRuntimeState();
    this.shop = new ShopSystem(this);
    this.cameras.main.setBackgroundColor("#09121b");

    const width = this.scale.width;
    const height = this.scale.height;
    this.isShortLandscape = width >= height && height <= 480;

    this.add.text(width / 2, this.isShortLandscape ? 24 : 38, "LOJA", {
      fontSize: this.isShortLandscape ? "24px" : "40px",
      fill: "#00ffff",
      fontStyle: "bold",
      stroke: "#000",
      strokeThickness: 6,
    }).setOrigin(0.5);

    this.add.text(width / 2, 76, "Compre skins, equipe no inventario e ative itens para a proxima run.", {
      fontSize: "16px",
      fill: "#ffffff",
    }).setOrigin(0.5).setVisible(!this.isShortLandscape);

    this.categories = [
      { id: "all", label: "TODOS" },
      { id: "inventory", label: "INVENTARIO" },
      { id: "skin", label: "SKINS" },
      { id: "consumivel", label: "CONSUMIVEIS" },
      { id: "powerup", label: "POWER-UPS" },
      { id: "cosmetico", label: "COSMETICOS" },
    ];

    this.createCategoryButtons();
    this.createHeader();
    this.createScrollArea(width, height);

    this.updateCategoryButtons();
    this.refreshUI();
    this.shop.ready?.then(() => {
      if (this.scene.isActive("ShopScene")) this.refreshUI();
    });
  }

  resetRuntimeState() {
    this.categoryButtons = [];
    this.isDragging = false;
    this.scrollY = 0;
    this.maxScroll = 0;
    this.itemsContainer = null;

    this.input?.removeAllListeners?.("pointerdown");
    this.input?.removeAllListeners?.("pointermove");
    this.input?.removeAllListeners?.("pointerup");
    this.input?.removeAllListeners?.("pointerupoutside");
    this.input?.removeAllListeners?.("wheel");
  }

  createCategoryButtons() {
    const margin = this.isShortLandscape ? 16 : 28;
    const buttonY = this.isShortLandscape ? 68 : 116;
    const buttonSpacing = this.isShortLandscape ? 6 : 8;
    const rowSpacing = this.isShortLandscape ? 32 : 42;
    const availableWidth = Math.max(280, this.scale.width - margin * 2);
    const minButtonWidth = this.isShortLandscape ? 82 : 106;
    const maxButtonWidth = this.isShortLandscape ? 118 : 142;
    const columns = Phaser.Math.Clamp(
      Math.floor((availableWidth + buttonSpacing) / (minButtonWidth + buttonSpacing)),
      2,
      this.categories.length
    );
    const buttonWidth = Math.min(
      maxButtonWidth,
      (availableWidth - (columns - 1) * buttonSpacing) / columns
    );

    this.categoryButtonRows = Math.ceil(this.categories.length / columns);
    this.headerY = (this.isShortLandscape ? 102 : 158) + (this.categoryButtonRows - 1) * rowSpacing;

    this.categories.forEach((category, index) => {
      const col = index % columns;
      const row = Math.floor(index / columns);
      const x = margin + col * (buttonWidth + buttonSpacing);
      const y = buttonY + row * rowSpacing;
      const button = this.add.rectangle(x, buttonY, buttonWidth, this.isShortLandscape ? 26 : 34, 0x14324a, 0.95)
        .setOrigin(0, 0.5)
        .setStrokeStyle(2, 0x00eaff)
        .setInteractive({ useHandCursor: true });

      button.setY(y);

      const buttonText = this.add.text(x + buttonWidth / 2, y, category.label, {
        fontSize: `${this.isShortLandscape ? 10 : buttonWidth < 118 ? 11 : 13}px`,
        fill: "#ffffff",
        fontStyle: "bold",
      }).setOrigin(0.5);

      button.on("pointerdown", () => {
        this.selectedCategory = category.id;
        this.updateCategoryButtons();
        this.refreshUI();
      });

      this.categoryButtons.push({ button, buttonText, category });
    });
  }

  createHeader() {
    const width = this.scale.width;
    const headerY = this.headerY ?? 158;

    this.categoryTitle = this.add.text(width / 2, headerY, "", {
      fontSize: "18px",
      fill: "#a4ffc4",
      fontStyle: "bold",
    }).setOrigin(0.5);

    const backButton = this.add.text(width - 20, 20, "VOLTAR", {
      fontSize: this.isShortLandscape ? "14px" : "18px",
      fill: "#ffff00",
      fontStyle: "bold",
      stroke: "#000",
      strokeThickness: 4,
    }).setOrigin(1, 0).setInteractive({ useHandCursor: true });

    backButton.on("pointerdown", () => this.scene.start("MenuScene"));

    this.coinText = this.add.text(42, headerY + 26, "", {
      fontSize: this.isShortLandscape ? "15px" : "22px",
      fill: "#ffffff",
      fontStyle: "bold",
      stroke: "#000",
      strokeThickness: 3,
    });

    this.messageText = this.add.text(42, headerY + 56, "", {
      fontSize: this.isShortLandscape ? "11px" : "15px",
      fill: "#a4ffc4",
      wordWrap: { width: width - 84 },
    });
  }

  createScrollArea(width, height) {
    this.scrollAreaTop = (this.headerY ?? 158) + (this.isShortLandscape ? 54 : 94);
    this.scrollAreaHeight = Math.max(this.isShortLandscape ? 96 : 120, height - this.scrollAreaTop - 18);
    this.scrollY = 0;
    this.maxScroll = 0;
    this.itemsContainer = this.add.container(0, this.scrollAreaTop);

    const maskShape = this.add.graphics();
    maskShape.fillStyle(0xffffff, 1);
    maskShape.fillRect(0, this.scrollAreaTop, width, this.scrollAreaHeight);
    maskShape.setVisible(false);
    this.itemsContainer.setMask(maskShape.createGeometryMask());

    this.input.on("pointerdown", (pointer) => {
      if (!this.isPointerInScroll(pointer)) return;
      this.isDragging = true;
      this.dragStartY = pointer.y;
      this.startScrollY = this.scrollY;
    });

    this.input.on("pointermove", (pointer) => {
      if (!this.isDragging) return;
      this.setScroll(this.startScrollY + pointer.y - this.dragStartY);
    });

    this.input.on("pointerup", () => {
      this.isDragging = false;
    });

    this.input.on("pointerupoutside", () => {
      this.isDragging = false;
    });

    this.input.on("wheel", (pointer, gameObjects, deltaX, deltaY) => {
      if (!this.isPointerInScroll(pointer)) return;
      this.setScroll(this.scrollY - deltaY * 0.5);
    });
  }

  isPointerInScroll(pointer) {
    return pointer.y >= this.scrollAreaTop && pointer.y <= this.scrollAreaTop + this.scrollAreaHeight;
  }

  updateCategoryButtons() {
    this.categoryButtons.forEach(({ button, buttonText, category }) => {
      const selected = category.id === this.selectedCategory;
      button.setFillStyle(selected ? 0x00eaff : 0x14324a, selected ? 1 : 0.95);
      button.setStrokeStyle(2, selected ? 0xffff00 : 0x00eaff);
      buttonText.setColor(selected ? "#001018" : "#ffffff");
    });
  }

  setScroll(scrollY) {
    this.scrollY = Phaser.Math.Clamp(scrollY, -this.maxScroll, 0);
    this.itemsContainer.setY(this.scrollAreaTop + this.scrollY);
  }

  refreshUI(message = "") {
    const state = this.shop.getState();
    const shopItems = this.shop.getShopItems(this.selectedCategory);

    this.coinText.setText(`Saldo: ${state.coinBalance} Moedas`);
    this.categoryTitle.setText(CATEGORY_LABELS[this.selectedCategory] ?? "LOJA");
    this.messageText.setText(message);

    this.itemsContainer.removeAll(true);
    this.scrollY = 0;

    const width = this.scale.width;
    const isNarrow = width < 760 || this.isShortLandscape;
    const cardWidth = Math.max(320, width - (isNarrow ? 32 : 96));
    const spacing = this.isShortLandscape ? 116 : isNarrow ? 152 : 176;
    const contentHeight = shopItems.length > 0 ? (shopItems.length - 1) * spacing + (this.isShortLandscape ? 116 : 154) : 0;
    this.maxScroll = Math.max(0, contentHeight - this.scrollAreaHeight);
    this.setScroll(0);

    if (shopItems.length === 0) {
      const emptyText = this.add.text(width / 2, 80, "Nada no inventario ainda. Compra alguma coisa bonita.", {
        fontSize: "18px",
        fill: "#ffcc00",
      }).setOrigin(0.5);

      this.itemsContainer.add(emptyText);
      return;
    }

    shopItems.forEach((item, index) => {
      this.createItemRow(item, index, cardWidth, isNarrow);
    });
  }

  createItemRow(item, index, cardWidth, isNarrow = false) {
    const width = this.scale.width;
    const compactRow = this.isShortLandscape;
    const rowY = index * (compactRow ? 116 : isNarrow ? 152 : 176);
    const cardX = width / 2;
    const cardY = rowY + (compactRow ? 54 : isNarrow ? 70 : 80);
    const accent = item.accent ?? 0x00eaff;
    const owned = this.shop.ownsItem(item.id);
    const cardHeight = compactRow ? 96 : isNarrow ? 126 : 142;
    const previewSize = compactRow ? 68 : isNarrow ? 88 : 116;
    const textX = cardX - cardWidth / 2 + (compactRow ? 88 : isNarrow ? 118 : 156);
    const actionX = width - (compactRow ? 82 : isNarrow ? 96 : 168);
    const actionWidth = compactRow ? 106 : isNarrow ? 126 : 164;

    const card = this.add.rectangle(cardX, cardY, cardWidth, cardHeight, owned ? 0x13202d : 0x111827, 0.98)
      .setStrokeStyle(2, owned ? accent : 0x00eaff)
      .setOrigin(0.5);

    const previewBg = this.add.rectangle(cardX - cardWidth / 2 + (compactRow ? 44 : isNarrow ? 58 : 82), cardY, previewSize, previewSize, 0x08131f, 0.98)
      .setStrokeStyle(2, accent)
      .setOrigin(0.5);

    const preview = this.createPreview(item, previewBg.x, previewBg.y, compactRow ? 56 : isNarrow ? 74 : 96);

    const rarity = item.rarity ? `${item.rarity} - ` : "";
    const typeLabel = `${rarity}${this.getTypeLabel(item)}`;

    const name = this.add.text(textX, cardY - (compactRow ? 38 : isNarrow ? 50 : 56), item.name, {
      fontSize: `${compactRow ? 13 : isNarrow ? 16 : 22}px`,
      fill: "#00ffff",
      fontStyle: "bold",
      wordWrap: { width: Math.max(170, actionX - textX - actionWidth / 2 - 12) },
    }).setOrigin(0, 0);

    const meta = this.add.text(textX, cardY - (compactRow ? 20 : isNarrow ? 27 : 28), typeLabel, {
      fontSize: `${compactRow ? 9 : isNarrow ? 11 : 13}px`,
      fill: "#ffff7f",
      fontStyle: "bold",
    }).setOrigin(0, 0);

    const desc = this.add.text(textX, cardY - (compactRow ? 5 : isNarrow ? 8 : 6), item.desc, {
      fontSize: `${compactRow ? 9 : isNarrow ? 11 : 15}px`,
      fill: "#ffffff",
      wordWrap: { width: Math.max(170, actionX - textX - actionWidth / 2 - 12) },
    }).setOrigin(0, 0);

    const status = this.add.text(actionX, cardY - (compactRow ? 30 : isNarrow ? 42 : 44), this.getItemStatus(item), {
      fontSize: `${compactRow ? 10 : isNarrow ? 12 : 15}px`,
      fill: owned ? "#a4ffc4" : "#ffff00",
      fontStyle: "bold",
      align: "center",
      wordWrap: { width: actionWidth },
    }).setOrigin(0.5);

    const buttonInfo = this.getButtonInfo(item);
    const button = this.add.rectangle(actionX, cardY + (compactRow ? 24 : isNarrow ? 28 : 30), actionWidth, compactRow ? 30 : isNarrow ? 36 : 42, buttonInfo.color)
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: buttonInfo.enabled });

    const buttonText = this.add.text(button.x, button.y, buttonInfo.label, {
      fontSize: `${compactRow ? 11 : isNarrow ? 13 : 17}px`,
      fill: "#ffffff",
      fontStyle: "bold",
    }).setOrigin(0.5);

    if (buttonInfo.enabled) {
      button.on("pointerdown", () => this.handleItemAction(item));
    } else {
      button.disableInteractive();
    }

    this.itemsContainer.add([
      card,
      previewBg,
      preview,
      name,
      meta,
      desc,
      status,
      button,
      buttonText,
    ].filter(Boolean));
  }

  createPreview(item, x, y, maxSize = 96) {
    if (item.type === "skin" && this.textures.exists(item.texture)) {
      const sprite = this.add.sprite(x, y + 8, item.texture, item.previewFrame ?? 0);
      const frameW = item.frameWidth || sprite.width || 96;
      const frameH = item.frameHeight || sprite.height || 96;
      sprite.setScale(Math.min(maxSize / frameW, maxSize / frameH));
      return sprite;
    }

    const circle = this.add.circle(x, y, Math.min(34, maxSize / 2.8), item.accent ?? 0x00eaff, 0.24)
      .setStrokeStyle(3, item.accent ?? 0x00eaff, 1);

    const label = this.add.text(x, y, this.getTypeIcon(item), {
      fontSize: "24px",
      fill: "#ffffff",
      fontStyle: "bold",
    }).setOrigin(0.5);

    const group = this.add.container(0, 0, [circle, label]);
    return group;
  }

  getTypeIcon(item) {
    if (item.type === "consumivel") return "+";
    if (item.type === "powerup") return "UP";
    if (item.type === "cosmetico") return "*";
    return "?";
  }

  getTypeLabel(item) {
    if (item.type === "skin") {
      const className = {
        alquimista: "Alquimista",
        coveiro: "Coveiro",
        bastiao: "Bastiao",
      }[item.classKey] ?? item.classKey;
      return `Skin de ${className}`;
    }

    if (item.type === "consumivel") return "Consumivel de proxima partida";
    if (item.type === "powerup") return "Power-up de proxima partida";
    return "Cosmetico permanente";
  }

  getItemStatus(item) {
    if (item.type === "skin") {
      if (this.shop.isSkinEquipped(item.id)) return "Equipada";
      if (this.shop.isPurchased(item.id)) return "No inventario";
      return `${item.price} Moedas`;
    }

    if (item.type === "consumivel" || item.type === "powerup") {
      const count = this.shop.getItemCount(item.id);
      if (this.shop.isActiveForNextRun(item.id)) return `Ativo - x${count}`;
      if (count > 0) return `Inventario x${count}`;
      return `${item.price} Moedas`;
    }

    if (this.shop.isPurchased(item.id)) return "Colecionado";
    return `${item.price} Moedas`;
  }

  getButtonInfo(item) {
    if (item.type === "skin") {
      if (!this.shop.isPurchased(item.id)) {
        return this.shop.canAfford(item.id)
          ? { label: "COMPRAR", color: 0x00aa55, enabled: true }
          : { label: "SEM SALDO", color: 0x70222a, enabled: false };
      }

      if (this.shop.isSkinEquipped(item.id)) {
        return { label: "EQUIPADA", color: 0x444444, enabled: false };
      }

      return { label: "EQUIPAR", color: 0x1464d2, enabled: true };
    }

    if (item.type === "consumivel" || item.type === "powerup") {
      const count = this.shop.getItemCount(item.id);
      if (count > 0) {
        if (this.shop.isActiveForNextRun(item.id)) {
          return { label: "ATIVO", color: 0x444444, enabled: false };
        }
        return { label: "ATIVAR", color: 0x1464d2, enabled: true };
      }

      return this.shop.canAfford(item.id)
        ? { label: "COMPRAR", color: 0x00aa55, enabled: true }
        : { label: "SEM SALDO", color: 0x70222a, enabled: false };
    }

    if (this.shop.isPurchased(item.id)) {
      return { label: "COMPRADO", color: 0x444444, enabled: false };
    }

    return this.shop.canAfford(item.id)
      ? { label: "COMPRAR", color: 0x00aa55, enabled: true }
      : { label: "SEM SALDO", color: 0x70222a, enabled: false };
  }

  handleItemAction(item) {
    if (item.type === "skin" && this.shop.isPurchased(item.id)) {
      const equipped = this.shop.equipSkin(item.id);
      this.refreshUI(equipped ? `${item.name} equipada!` : "Nao foi possivel equipar essa skin.");
      return;
    }

    if ((item.type === "consumivel" || item.type === "powerup") && this.shop.getItemCount(item.id) > 0) {
      const activated = this.shop.activateItem(item.id);
      this.refreshUI(activated ? `${item.name} ativado para a proxima partida.` : "Nao foi possivel ativar o item.");
      return;
    }

    const result = this.shop.purchaseItem(item.id);
    if (!result.ok) {
      this.refreshUI(result.reason === "coins" ? "Moedas insuficientes." : "Nao foi possivel completar a compra.");
      return;
    }

    if (item.type === "skin") {
      this.shop.equipSkin(item.id);
      this.refreshUI(`${item.name} comprada e equipada!`);
      return;
    }

    this.refreshUI(`${item.name} comprado e enviado para o inventario.`);
  }
}
