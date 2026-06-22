import { supabase } from "../supabaseClient.js";

const STATE_TABLE = "user_game_state";
const CACHE_PREFIX = "chaosRushPlayerStateV1";
const GUEST_ID = "guest";

function safeParse(value, fallback) {
  try {
    return JSON.parse(value);
  } catch (error) {
    return fallback;
  }
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function normalizeCoins(value = {}) {
  return {
    coinBalance: Math.max(0, Math.floor(Number(value.coinBalance) || 500)),
    lastDailyClaim: value.lastDailyClaim || null,
  };
}

function normalizeShop(value = {}) {
  return {
    purchased: Array.isArray(value.purchased) ? [...new Set(value.purchased.filter(Boolean))] : [],
    inventory: value.inventory && typeof value.inventory === "object" ? { ...value.inventory } : {},
    equippedSkins: value.equippedSkins && typeof value.equippedSkins === "object" ? { ...value.equippedSkins } : {},
    activeNextRun: Array.isArray(value.activeNextRun) ? [...new Set(value.activeNextRun.filter(Boolean))] : [],
  };
}

function normalizeState(value = {}) {
  return {
    coins: normalizeCoins(value.coins),
    shop: normalizeShop(value.shop),
    battlePass: value.battlePass && typeof value.battlePass === "object" ? { ...value.battlePass } : null,
  };
}

function getStoredUser() {
  if (typeof window === "undefined" || !window.localStorage) return {};
  return safeParse(window.localStorage.getItem("chaos_user") || "{}", {});
}

function getIdentityKey(identity = {}) {
  return identity.id || identity.email || GUEST_ID;
}

class PlayerStateStore {
  constructor() {
    this.identity = getStoredUser();
    this.state = this.loadLocal();
    this.listeners = new Set();
    this.saveTimer = null;
    this.isRemoteAvailable = true;
    this.ready = this.hydrate();
  }

  cacheKey(identity = this.identity) {
    return `${CACHE_PREFIX}:${getIdentityKey(identity)}`;
  }

  createInitialState() {
    return normalizeState({});
  }

  loadLocal(identity = this.identity) {
    if (typeof window === "undefined" || !window.localStorage) {
      return this.createInitialState();
    }

    const cached = safeParse(window.localStorage.getItem(this.cacheKey(identity)), null);
    return cached ? normalizeState(cached) : this.createInitialState();
  }

  saveLocal() {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.setItem(this.cacheKey(), JSON.stringify(this.state));
  }

  emitChange() {
    this.listeners.forEach((listener) => listener(this.getState()));
  }

  onChange(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getState() {
    return clone(this.state);
  }

  getCoinState() {
    return clone(this.state.coins);
  }

  setCoinState(nextCoins) {
    this.state.coins = normalizeCoins(nextCoins);
    this.persist();
  }

  getShopState() {
    return clone(this.state.shop);
  }

  setShopState(nextShop) {
    this.state.shop = normalizeShop(nextShop);
    this.persist();
  }

  getBattlePassState() {
    return this.state.battlePass ? clone(this.state.battlePass) : null;
  }

  setBattlePassState(nextBattlePass) {
    this.state.battlePass = nextBattlePass && typeof nextBattlePass === "object" ? clone(nextBattlePass) : null;
    this.persist();
  }

  persist() {
    this.saveLocal();
    this.emitChange();
    this.queueRemoteSave();
  }

  queueRemoteSave() {
    if (!this.identity?.id || !this.isRemoteAvailable) return;

    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      this.saveRemote().catch((error) => {
        console.warn("PlayerStateStore: nao foi possivel sincronizar estado", error.message);
      });
    }, 350);
  }

  async switchUser(identity) {
    this.identity = {
      id: identity?.id || null,
      email: identity?.email || null,
      nome: identity?.nome || identity?.name || identity?.email || "Jogador",
    };
    this.state = this.loadLocal(this.identity);
    this.emitChange();
    this.ready = this.hydrate();
    await this.ready;
  }

  async hydrate() {
    const storedUser = getStoredUser();
    let authUser = null;

    try {
      const { data } = await supabase.auth.getUser();
      authUser = data?.user || null;
    } catch (error) {
      authUser = null;
    }

    const nextIdentity = {
      id: authUser?.id || storedUser.id || null,
      email: authUser?.email || storedUser.email || null,
      nome: authUser?.user_metadata?.nome || storedUser.nome || authUser?.email || storedUser.email || "Jogador",
    };

    const changedUser = getIdentityKey(nextIdentity) !== getIdentityKey(this.identity);
    this.identity = nextIdentity;
    if (changedUser) {
      this.state = this.loadLocal(nextIdentity);
      this.emitChange();
    }

    if (!this.identity.id) {
      this.saveLocal();
      return this.getState();
    }

    try {
      const { data, error } = await supabase
        .from(STATE_TABLE)
        .select("game_state")
        .eq("user_id", this.identity.id)
        .maybeSingle();

      if (error) throw error;

      if (data?.game_state) {
        this.state = normalizeState(data.game_state);
        this.saveLocal();
        this.emitChange();
      } else {
        await this.saveRemote();
      }

      this.isRemoteAvailable = true;
    } catch (error) {
      this.isRemoteAvailable = false;
      console.warn("PlayerStateStore: usando cache local por usuario. Confira a tabela user_game_state.", error.message);
    }

    return this.getState();
  }

  async saveRemote() {
    if (!this.identity?.id) return false;

    const payload = {
      user_id: this.identity.id,
      email: this.identity.email,
      game_state: this.getState(),
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase
      .from(STATE_TABLE)
      .upsert(payload, { onConflict: "user_id" });

    if (error) throw error;
    this.isRemoteAvailable = true;
    return true;
  }
}

export function getPlayerStateStore() {
  if (typeof window !== "undefined") {
    window.__chaosRushPlayerStateStore ||= new PlayerStateStore();
    return window.__chaosRushPlayerStateStore;
  }

  return new PlayerStateStore();
}
