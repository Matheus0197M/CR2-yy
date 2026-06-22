import { getPlayerStateStore } from "./PlayerStateStore.js";

export default class CoinSystem {
  constructor(scene) {
    this.scene = scene;
    this.store = getPlayerStateStore();
    this.state = this.loadState();
    this.ready = this.store.ready;

    this.unsubscribe = this.store.onChange(() => {
      this.state = this.loadState();
    });
    this.scene?.events?.once?.("shutdown", () => this.unsubscribe?.());
  }

  loadState() {
    return {
      ...this.createInitialState(),
      ...this.store.getCoinState(),
    };
  }

  saveState() {
    try {
      this.store.setCoinState(this.state);
    } catch (error) {
      console.warn("CoinSystem: nao foi possivel salvar estado", error);
    }
  }

  createInitialState() {
    return {
      coinBalance: 500,
      lastDailyClaim: null,
    };
  }

  todayString() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  getCoinBalance() {
    return this.state.coinBalance || 0;
  }

  hasClaimedToday() {
    return this.state.lastDailyClaim === this.todayString();
  }

  addCoins(amount) {
    if (!amount || amount <= 0) return false;
    this.state.coinBalance = (this.state.coinBalance || 0) + Math.floor(amount);
    this.saveState();
    return true;
  }

  spendCoins(amount) {
    if (!amount || amount <= 0) return false;
    if (amount > this.getCoinBalance()) return false;
    this.state.coinBalance -= Math.floor(amount);
    this.saveState();
    return true;
  }

  canAfford(amount) {
    return this.getCoinBalance() >= amount;
  }

  claimDailyCoins(amount = 150) {
    if (this.hasClaimedToday()) return 0;
    const coins = Math.max(0, Math.floor(amount));
    this.state.coinBalance = this.getCoinBalance() + coins;
    this.state.lastDailyClaim = this.todayString();
    this.saveState();
    return coins;
  }

  getState() {
    return {
      coinBalance: this.getCoinBalance(),
      lastDailyClaim: this.state.lastDailyClaim,
    };
  }
}
