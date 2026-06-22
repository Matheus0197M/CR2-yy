export const SKIN_ITEMS = [
  {
    id: "skin_alquimista_veu_astral",
    name: "Alquimista Veu Astral",
    desc: "Manto de nebulosa violeta, frascos estelares e brilhos dourados de outro plano.",
    price: 650,
    type: "skin",
    classKey: "alquimista",
    rarity: "Epica",
    texture: "skin_alquimista_veu_astral",
    asset: "assets/Sprites/skins/alquimista-veu-astral.png?v=alquimista-novo-skins-v1",
    frameWidth: 192,
    frameHeight: 256,
    endFrame: 6,
    previewFrame: 2,
    accent: 0xb76cff,
  },
  {
    id: "skin_alquimista_hextech",
    name: "Alquimista Hextech",
    desc: "Vidro arcano, metal ciano e energia verde instavel para uma alquimia de elite.",
    price: 720,
    type: "skin",
    classKey: "alquimista",
    rarity: "Lendaria",
    texture: "skin_alquimista_hextech",
    asset: "assets/Sprites/skins/alquimista-hextech.png?v=alquimista-novo-skins-v1",
    frameWidth: 192,
    frameHeight: 256,
    endFrame: 6,
    previewFrame: 3,
    accent: 0x31f7d7,
  },
  {
    id: "skin_coveiro_rei_abissal",
    name: "Coveiro Rei Abissal",
    desc: "Um carrasco oceanico com foice fria, sombras profundas e detalhes de nobreza perdida.",
    price: 680,
    type: "skin",
    classKey: "coveiro",
    rarity: "Epica",
    texture: "skin_coveiro_rei_abissal",
    asset: "assets/Sprites/skins/coveiro-rei-abissal.png",
    frameWidth: 288,
    frameHeight: 360,
    endFrame: 13,
    previewFrame: 4,
    accent: 0x54d8ff,
  },
  {
    id: "skin_coveiro_necroflor",
    name: "Coveiro Necroflor Rubra",
    desc: "Petalas carmesim, veneno funerario e uma foice de jardim proibido.",
    price: 760,
    type: "skin",
    classKey: "coveiro",
    rarity: "Lendaria",
    texture: "skin_coveiro_necroflor",
    asset: "assets/Sprites/skins/coveiro-necroflor.png",
    frameWidth: 288,
    frameHeight: 360,
    endFrame: 13,
    previewFrame: 6,
    accent: 0xff4f8f,
  },
  {
    id: "skin_bastiao_forja_solar",
    name: "Bastiao Forja Solar",
    desc: "Armadura dourada, nucleo incandescente e calor de uma maquina feita para eclipses.",
    price: 700,
    type: "skin",
    classKey: "bastiao",
    rarity: "Epica",
    texture: "skin_bastiao_forja_solar",
    asset: "assets/Sprites/skins/bastiao-forja-solar.png",
    frameWidth: 128,
    frameHeight: 128,
    endFrame: 21,
    previewFrame: 2,
    accent: 0xffb13b,
  },
  {
    id: "skin_bastiao_nucleo_glacial",
    name: "Bastiao Nucleo Glacial",
    desc: "Placas azuladas, vapor frio e uma fornalha impossivel queimando gelo.",
    price: 760,
    type: "skin",
    classKey: "bastiao",
    rarity: "Lendaria",
    texture: "skin_bastiao_nucleo_glacial",
    asset: "assets/Sprites/skins/bastiao-nucleo-glacial.png",
    frameWidth: 128,
    frameHeight: 128,
    endFrame: 21,
    previewFrame: 3,
    accent: 0x8ee8ff,
  },
];

export const UTILITY_ITEMS = [
  {
    id: "boost_xp",
    name: "Catalisador de XP",
    desc: "Ative no inventario para ganhar +50% de XP na proxima partida.",
    price: 300,
    type: "consumivel",
    effect: "xpBoost",
    accent: 0xa64dff,
  },
  {
    id: "vida_extra",
    name: "Coracao de Reserva",
    desc: "Ative no inventario para comecar a proxima partida com +30 HP maximo.",
    price: 250,
    type: "consumivel",
    effect: "bonusHp",
    accent: 0x44ff77,
  },
  {
    id: "frasco_poderoso",
    name: "Ampola Primordial",
    desc: "Ative no inventario para causar +20% de dano na proxima partida.",
    price: 400,
    type: "powerup",
    effect: "damageBoost",
    accent: 0xffaa44,
  },
];

export const COSMETIC_ITEMS = [
  {
    id: "traco_neon",
    name: "Traco Neon",
    desc: "Cosmetico de perfil para futuras trilhas e molduras de movimento.",
    price: 300,
    type: "cosmetico",
    accent: 0x00ffcc,
  },
  {
    id: "spray_chaos",
    name: "Spray do Caos",
    desc: "Colecionavel de inventario para marcar vitorias futuras.",
    price: 250,
    type: "cosmetico",
    accent: 0xff4d4d,
  },
  {
    id: "borda_lendaria",
    name: "Borda Lendaria",
    desc: "Colecionavel permanente para o perfil do jogador.",
    price: 350,
    type: "cosmetico",
    accent: 0xffd447,
  },
];

export const SHOP_ITEMS = [
  ...SKIN_ITEMS,
  ...UTILITY_ITEMS,
  ...COSMETIC_ITEMS,
];

export function getShopItem(itemId) {
  return SHOP_ITEMS.find((item) => item.id === itemId) ?? null;
}

export function getSkinById(skinId) {
  return SKIN_ITEMS.find((skin) => skin.id === skinId) ?? null;
}

export function getSkinsForClass(classKey) {
  return SKIN_ITEMS.filter((skin) => skin.classKey === classKey);
}
