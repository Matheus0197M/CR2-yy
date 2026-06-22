import CoinSystem from "./CoinSystem.js";
import { getPlayerStateStore } from "./PlayerStateStore.js";
import {
  SHOP_ITEMS,
  getShopItem,
  getSkinById,
} from "./SkinCatalog.js";

const RUN_ITEM_TYPES = new Set(["consumivel", "powerup"]);
const PERMANENT_TYPES = new Set(["skin", "cosmetico"]);

function uniqueArray(value) {
  return [...new Set(Array.isArray(value) ? value.filter(Boolean) : [])];
}

export default class ShopSystem {
  constructor(scene) {
    this.scene = scene;
    this.store = getPlayerStateStore();
    this.coinSystem = new CoinSystem(scene);
    this.state = this.loadState();
    this.ready = this.store.ready;
    this.unsubscribe = this.store.onChange(() => {
      this.state = this.loadState();
    });
    this.scene?.events?.once?.("shutdown", () => this.unsubscribe?.());
  }

  createInitialState() {
    return {
      purchased: [],
      inventory: {},
      equippedSkins: {},
      activeNextRun: [],
    };
  }

  loadState() {
    return this.normalizeState(this.store.getShopState());
  }

  normalizeState(state) {
    const initial = this.createInitialState();
    const purchased = uniqueArray(state.purchased);
    const inventory = { ...initial.inventory };

    if (state.inventory && typeof state.inventory === "object") {
      Object.entries(state.inventory).forEach(([itemId, count]) => {
        const safeCount = Math.max(0, Math.floor(Number(count) || 0));
        if (safeCount > 0) inventory[itemId] = safeCount;
      });
    }

    purchased.forEach((itemId) => {
      const item = getShopItem(itemId);
      if (item && PERMANENT_TYPES.has(item.type)) {
        inventory[itemId] = Math.max(1, inventory[itemId] || 0);
      }
    });

    const equippedSkins = {};
    if (state.equippedSkins && typeof state.equippedSkins === "object") {
      Object.entries(state.equippedSkins).forEach(([classKey, skinId]) => {
        const skin = getSkinById(skinId);
        if (skin && skin.classKey === classKey && purchased.includes(skinId)) {
          equippedSkins[classKey] = skinId;
        }
      });
    }

    const activeNextRun = uniqueArray(state.activeNextRun).filter((itemId) => {
      const item = getShopItem(itemId);
      return item && RUN_ITEM_TYPES.has(item.type) && (inventory[itemId] || 0) > 0;
    });

    return {
      purchased,
      inventory,
      equippedSkins,
      activeNextRun,
    };
  }

  saveState() {
    try {
      this.store.setShopState(this.state);
    } catch (error) {
      console.warn("ShopSystem: nao foi possivel salvar inventario", error);
    }
  }

  getShopItems(filterType = "all") {
    if (filterType === "inventory") {
      return this.getInventoryItems();
    }

    if (filterType === "all") {
      return SHOP_ITEMS;
    }

    return SHOP_ITEMS.filter((item) => item.type === filterType);
  }

  getInventoryItems() {
    return SHOP_ITEMS.filter((item) => this.ownsItem(item.id));
  }

  getCoinBalance() {
    return this.coinSystem.getCoinBalance();
  }

  ownsItem(itemId) {
    return this.getItemCount(itemId) > 0 || this.isPurchased(itemId);
  }

  isPurchased(itemId) {
    return this.state.purchased.includes(itemId);
  }

  getItemCount(itemId) {
    return Math.max(0, Math.floor(this.state.inventory[itemId] || 0));
  }

  canAfford(itemId) {
    const item = getShopItem(itemId);
    return !!item && this.coinSystem.canAfford(item.price);
  }

  purchaseItem(itemId) {
    const item = getShopItem(itemId);
    if (!item) return { ok: false, reason: "missing" };

    if (PERMANENT_TYPES.has(item.type) && this.isPurchased(itemId)) {
      return { ok: false, reason: "owned" };
    }

    if (!this.coinSystem.canAfford(item.price)) {
      return { ok: false, reason: "coins" };
    }

    const spent = this.coinSystem.spendCoins(item.price);
    if (!spent) return { ok: false, reason: "coins" };

    if (PERMANENT_TYPES.has(item.type)) {
      this.state.purchased = uniqueArray([...this.state.purchased, itemId]);
      this.state.inventory[itemId] = 1;
    } else {
      this.state.inventory[itemId] = this.getItemCount(itemId) + 1;
    }

    this.saveState();
    return { ok: true, item };
  }

  equipSkin(itemId) {
    const skin = getSkinById(itemId);
    if (!skin || !this.isPurchased(itemId)) return false;

    this.state.equippedSkins[skin.classKey] = itemId;
    this.saveState();
    return true;
  }

  unequipSkin(classKey) {
    if (!this.state.equippedSkins[classKey]) return false;

    delete this.state.equippedSkins[classKey];
    this.saveState();
    return true;
  }

  isSkinEquipped(itemId) {
    const skin = getSkinById(itemId);
    return !!skin && this.state.equippedSkins[skin.classKey] === itemId;
  }

  getEquippedSkin(classKey) {
    const skinId = this.state.equippedSkins[classKey];
    const skin = getSkinById(skinId);

    if (!skin || !this.isPurchased(skin.id)) {
      return null;
    }

    return skin;
  }

  activateItem(itemId) {
    const item = getShopItem(itemId);
    if (!item || !RUN_ITEM_TYPES.has(item.type)) return false;
    if (this.getItemCount(itemId) <= 0) return false;

    this.state.activeNextRun = uniqueArray([...this.state.activeNextRun, itemId]);
    this.saveState();
    return true;
  }

  deactivateItem(itemId) {
    const next = this.state.activeNextRun.filter((id) => id !== itemId);
    if (next.length === this.state.activeNextRun.length) return false;

    this.state.activeNextRun = next;
    this.saveState();
    return true;
  }

  isActiveForNextRun(itemId) {
    return this.state.activeNextRun.includes(itemId);
  }

  consumeActiveRunItems() {
    const consumed = [];

    this.state.activeNextRun.forEach((itemId) => {
      const item = getShopItem(itemId);
      if (!item || !RUN_ITEM_TYPES.has(item.type)) return;
      if (this.getItemCount(itemId) <= 0) return;

      this.state.inventory[itemId] = this.getItemCount(itemId) - 1;
      if (this.state.inventory[itemId] <= 0) {
        delete this.state.inventory[itemId];
      }

      consumed.push(item);
    });

    this.state.activeNextRun = [];
    this.saveState();
    return consumed;
  }

  getState() {
    return {
      coinBalance: this.coinSystem.getCoinBalance(),
      purchased: [...this.state.purchased],
      inventory: { ...this.state.inventory },
      equippedSkins: { ...this.state.equippedSkins },
      activeNextRun: [...this.state.activeNextRun],
      shopItems: this.getShopItems(),
    };
  }
}
