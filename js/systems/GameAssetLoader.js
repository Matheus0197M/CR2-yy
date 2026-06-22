import { SKIN_ITEMS } from "./SkinCatalog.js";

export const ENEMY_SPRITESHEETS = [
  "chaser",
  "fast",
  "wanderer",
  "shooter",
  "tank",
  "splitter",
  "elite",
  "boss-titan",
  "boss-summoner",
  "boss-vortex"
];

function loadImageIfMissing(scene, key, url) {
  if (!scene.textures.exists(key)) {
    scene.load.image(key, url);
  }
}

function loadSpritesheetIfMissing(scene, key, url, config) {
  if (!scene.textures.exists(key)) {
    scene.load.spritesheet(key, url, config);
  }
}

export function preloadRunAssets(scene) {
  loadImageIfMissing(scene, "map", "assets/img/mapa atualizado pt4.png");

  loadSpritesheetIfMissing(scene, "alquimista_novo", "assets/Sprites/alquimista-novo.png?v=alquimista-menor-v3", {
    frameWidth: 192,
    frameHeight: 256,
    endFrame: 6
  });

  loadSpritesheetIfMissing(scene, "coveiro", "assets/Sprites/coveiro-recortado.png?v=coveiro-anim-v2", {
    frameWidth: 288,
    frameHeight: 360,
    endFrame: 13
  });

  loadSpritesheetIfMissing(scene, "bastiao", "assets/Sprites/karg-clean.png", {
    frameWidth: 128,
    frameHeight: 128,
    endFrame: 21
  });

  loadSpritesheetIfMissing(scene, "foiceGirando", "assets/Sprites/foice-girando-recortada.png", {
    frameWidth: 160,
    frameHeight: 160,
    endFrame: 39
  });

  ENEMY_SPRITESHEETS.forEach((name) => {
    const key = `enemy-${name}`;
    loadSpritesheetIfMissing(scene, key, `assets/Sprites/enemies/${key}.png`, {
      frameWidth: 32,
      frameHeight: 32,
      endFrame: 3
    });
  });

  SKIN_ITEMS.forEach((skin) => {
    loadSpritesheetIfMissing(scene, skin.texture, skin.asset, {
      frameWidth: skin.frameWidth,
      frameHeight: skin.frameHeight,
      endFrame: skin.endFrame,
    });
  });
}

export function ensureGeneratedTextures(scene) {
  const shapes = [
    { key: "player", color: 0xffffff, type: "rect", w: 20, h: 20 },
    { key: "enemy", color: 0xff3333, type: "rect", w: 20, h: 20 },
    { key: "xp_orb", color: 0x6a00ff, type: "circle", r: 5 },
    { key: "flask", color: 0xffffff, type: "rect", w: 8, h: 8 }
  ];

  shapes.forEach((shape) => {
    if (scene.textures.exists(shape.key)) return;

    const gfx = scene.make.graphics({ x: 0, y: 0, add: false });
    gfx.fillStyle(shape.color, 1);

    if (shape.type === "rect") {
      gfx.fillRect(0, 0, shape.w, shape.h);
    } else {
      gfx.fillCircle(shape.r, shape.r, shape.r);
    }

    gfx.generateTexture(shape.key, shape.w || shape.r * 2, shape.h || shape.r * 2);
    gfx.destroy();
  });

  if (!scene.textures.exists("pixel")) {
    const gfx = scene.make.graphics({ x: 0, y: 0, add: false });
    gfx.fillStyle(0xffffff, 1);
    gfx.fillRect(0, 0, 1, 1);
    gfx.generateTexture("pixel", 1, 1);
    gfx.destroy();
  }
}
