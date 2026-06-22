const CACHE_VERSION = 'chaos-rush-pwa-v13';
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;
const NETWORK_TIMEOUT_MS = 3500;

const CORE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css',
  './js/phaser.min.js',
  './js/pwa.js',
  './js/main.js',
  './js/VirtualJoystick.js',
  './js/supabaseClient.js',
  './js/Director/SpawnDirector.js',
  './js/entities/Enemy/EnemyBullet.js',
  './js/entities/Enemy/enemy.js',
  './js/entities/Player/DamagePlayer.js',
  './js/entities/Player/PlayerClass.js',
  './js/entities/Player/StatsPlayer.js',
  './js/entities/Player/UpgradeVisualEffects.js',
  './js/entities/Player/player.js',
  './js/entities/XPOrb.js',
  './js/scene/BattlePassScene.js',
  './js/scene/LoadingScene.js',
  './js/scene/LoginScene.js',
  './js/scene/MainScene.js',
  './js/scene/MenuScene.js',
  './js/scene/PauseMenu.js',
  './js/scene/RegisterScene.js',
  './js/scene/ShopScene.js',
  './js/systems/BattlePassSystem.js',
  './js/systems/ClassSystems.js',
  './js/systems/CoinSystem.js',
  './js/systems/GameAssetLoader.js',
  './js/systems/PassiveSystem/PassiveAlquimista.js',
  './js/systems/PassiveSystem/PassiveBastiao.js',
  './js/systems/PassiveSystem/PassiveCoveiro.js',
  './js/systems/PassiveSystem/PassiveSystem.js',
  './js/systems/PlayerStateStore.js',
  './js/systems/RankingService.js',
  './js/systems/RenderCompatibility.js',
  './js/systems/ShopSystem.js',
  './js/systems/SkinCatalog.js',
  './js/systems/UpgradeSystem.js',
  './js/systems/WeaponSystem.js'
];

const GAME_ASSET_URLS = [
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/img/Logotipo CHAOS RUSH.png',
  './assets/img/menu-init-1.png',
  './assets/img/mapa atualizado pt4.png',
  './assets/music/menu-music1.mp3',
  './assets/Sprites/alquimista-novo.png',
  './assets/Sprites/coveiro-recortado.png',
  './assets/Sprites/foice-girando-recortada.png',
  './assets/Sprites/karg-clean.png',
  './assets/Sprites/karg.png',
  './assets/Sprites/enemies/enemy-boss-summoner.png',
  './assets/Sprites/enemies/enemy-boss-titan.png',
  './assets/Sprites/enemies/enemy-boss-vortex.png',
  './assets/Sprites/enemies/enemy-chaser.png',
  './assets/Sprites/enemies/enemy-elite.png',
  './assets/Sprites/enemies/enemy-fast.png',
  './assets/Sprites/enemies/enemy-shooter.png',
  './assets/Sprites/enemies/enemy-splitter.png',
  './assets/Sprites/enemies/enemy-tank.png',
  './assets/Sprites/enemies/enemy-wanderer.png',
  './assets/Sprites/skins/alquimista-hextech.png',
  './assets/Sprites/skins/alquimista-veu-astral.png',
  './assets/Sprites/skins/bastiao-forja-solar.png',
  './assets/Sprites/skins/bastiao-nucleo-glacial.png',
  './assets/Sprites/skins/coveiro-necroflor.png',
  './assets/Sprites/skins/coveiro-rei-abissal.png'
];

function cacheKeyFor(request) {
  const url = new URL(typeof request === 'string' ? request : request.url, self.location.href);

  if (url.origin === self.location.origin) {
    url.search = '';
  }

  return url.href;
}

async function putInCache(cacheName, request, response) {
  if (!response || !response.ok) return;

  const cache = await caches.open(cacheName);
  await cache.put(cacheKeyFor(request), response.clone());
}

async function addAllBestEffort(cache, urls) {
  await Promise.allSettled(
    urls.map(async (url) => {
      const response = await fetch(url, { cache: 'reload' });
      if (!response.ok) {
        throw new Error(`Precache failed: ${url} (${response.status})`);
      }
      await cache.put(cacheKeyFor(url), response);
    })
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE)
      .then(async (cache) => {
        await cache.addAll(CORE_URLS);
        await addAllBestEffort(cache, GAME_ASSET_URLS);
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => !key.startsWith(CACHE_VERSION))
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

async function cacheFirst(request) {
  const cached = await caches.match(request, { ignoreSearch: true });
  if (cached) return cached;

  const response = await fetch(request);
  await putInCache(RUNTIME_CACHE, request, response);
  return response;
}

async function networkFirst(request, options = {}) {
  const timeoutMs = options.timeoutMs ?? NETWORK_TIMEOUT_MS;
  let timeoutId;

  const network = fetch(request, { cache: 'reload' })
    .then(async (response) => {
      await putInCache(RUNTIME_CACHE, request, response);
      return response;
    });

  const timeout = new Promise((resolve) => {
    timeoutId = setTimeout(() => resolve(null), timeoutMs);
  });

  try {
    const response = await Promise.race([network, timeout]);
    if (response) return response;

    const cached = await caches.match(request, { ignoreSearch: true });
    if (cached) return cached;

    return await network;
  } catch (error) {
    const cached = await caches.match(request, { ignoreSearch: true });
    if (cached) return cached;
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) {
    if (url.hostname === 'cdn.jsdelivr.net') {
      event.respondWith(networkFirst(request));
    }
    return;
  }

  if (request.mode === 'navigate') {
    const indexRequest = new Request(new URL('./index.html', self.location.href));
    event.respondWith(networkFirst(indexRequest));
    return;
  }

  if (
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.webmanifest')
  ) {
    event.respondWith(networkFirst(request));
    return;
  }

  event.respondWith(cacheFirst(request));
});
