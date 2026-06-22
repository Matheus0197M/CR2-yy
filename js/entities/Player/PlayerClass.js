import PassiveAlquimista from "../../systems/PassiveSystem/PassiveAlquimista.js";
import PassiveCoveiro from "../../systems/PassiveSystem/PassiveCoveiro.js";
import PassiveBastiao from "../../systems/PassiveSystem/PassiveBastiao.js";

export const PLAYER_CLASSES = {
  alquimista: {
    key: "alquimista",
    texture: "alquimista_novo",
    frame: 0,

    stats: {
      maxHP: 150,
      damage: 1.1,
      critChance: 0.05,
      critDamage: 1.6,
      projectileSpeed: 1.1,
      globalCD: 0.95,
      aoe: 1.15,
      xpGain: 1.1,
      pickupRadius: 1.3,
      dotDamageBonus: 0.15,
      debuffDurationMultiplier: 1.2,
      auraRange: 120,
      potionRange: 450,
      potionArea: 1.15,
      potionDuration: 1
    },

    animations: {
      idle: { start: 0, end: 0, frameRate: 1, repeat: -1 },
      walk: { start: 0, end: 3, frameRate: 7, repeat: -1 },
      throw: { start: 4, end: 6, frameRate: 10, repeat: 0 }
    },
    passive: PassiveAlquimista,
    weaponKey: "frascoInstavel",
    spriteWidth: 192,
    spriteHeight: 256,
    hitboxWidth: 52,
    hitboxHeight: 88,
    hitboxOffsetX: 70,
    hitboxOffsetY: 160,
    spriteScale: 0.5
  },

  coveiro: {
    key: "coveiro",
    texture: "coveiro",
    frame: 0,

    stats: {
      maxHP: 100,
      armor: 2,
      lifesteal: 0.05,
      dotDamageBonus: 0.3,
      debuffDurationMultiplier: 1.4,
      auraRange: 110,
      scytheRange: 300,
      scytheDuration: 1500,
      scytheCount: 1
    },

    animations: {
      idle: { start: 0, end: 0, frameRate: 1, repeat: -1 },
      throw: { frames: [2, 3, 7], frameRate: 11, repeat: 0 },
      walk: { frames: [0, 1, 4, 5], frameRate: 7, repeat: -1 }
    },

    passive: PassiveCoveiro,
    weaponKey: "foiceEnferrujada",
    spriteWidth: 288,
    spriteHeight: 360,
    hitboxWidth: 100,
    hitboxHeight: 150,
    hitboxOffsetX: 94,
    hitboxOffsetY: 190,
    spriteScale: 0.24
  },

  bastiao: {
    key: "bastiao",
    texture: "bastiao",
    frame: 1,
    damageMultiplier: 0.5,

    stats: {
      maxHP: 360,
      armor: 8,
      damage: 0.5,
      damageMultiplier: 0.5,
      attackSpeed: 0.65,
      auraRange: 140
    },

    animations: {
      idle: { start: 1, end: 4, frameRate: 4, repeat: -1 },
      walk: { start: 12, end: 19, frameRate: 9, repeat: -1 }
    },

    passive: PassiveBastiao,
    weaponKey: "pilarCombustao",
    spriteWidth: 128,
    spriteHeight: 128,
    hitboxWidth: 56,
    hitboxHeight: 76,
    hitboxOffsetX: 36,
    hitboxOffsetY: 48,
    spriteScale: 0.82
  }
};
