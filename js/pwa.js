(function () {
  const INSTALL_BUTTON_ID = 'pwa-install-button';
  let deferredPrompt = null;

  function isStandalone() {
    return window.matchMedia?.('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;
  }

  function ensureInstallButton() {
    if (isStandalone() || document.getElementById(INSTALL_BUTTON_ID)) return;

    const button = document.createElement('button');
    button.id = INSTALL_BUTTON_ID;
    button.type = 'button';
    button.textContent = 'Instalar';
    button.setAttribute('aria-label', 'Instalar Chaos Rush');
    button.hidden = true;
    document.body.appendChild(button);

    button.addEventListener('click', async () => {
      if (!deferredPrompt) return;

      button.hidden = true;
      deferredPrompt.prompt();

      try {
        await deferredPrompt.userChoice;
      } finally {
        deferredPrompt = null;
      }
    });
  }

  function ensureRotateHint() {
    if (document.getElementById('pwa-rotate-hint')) return;

    const hint = document.createElement('div');
    hint.id = 'pwa-rotate-hint';
    hint.innerHTML = `
      <strong>Gire o celular</strong>
      <span>Chaos Rush foi feito para jogar na horizontal.</span>
    `;
    document.body.appendChild(hint);
  }

  async function lockLandscape() {
    try {
      await screen.orientation?.lock?.('landscape');
    } catch (error) {
      // Alguns navegadores so permitem travar orientacao depois de interacao do usuario.
    }
  }

  function bindLandscapeLock() {
    lockLandscape();

    ['pointerdown', 'touchstart', 'keydown'].forEach((eventName) => {
      window.addEventListener(eventName, lockLandscape, {
        passive: true
      });
    });
  }

  function showInstallButton() {
    ensureInstallButton();
    const button = document.getElementById(INSTALL_BUTTON_ID);
    if (button && deferredPrompt) button.hidden = false;
  }

  function isLocalDev() {
    return ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
  }

  async function clearLocalDevCaches() {
    if (!isLocalDev()) return false;

    let changed = false;

    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((registration) => registration.unregister()));
      changed = changed || registrations.length > 0 || Boolean(navigator.serviceWorker.controller);
    }

    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
      changed = changed || keys.length > 0;
    }

    return changed;
  }

  if ('serviceWorker' in navigator) {
    let reloadingForServiceWorker = false;

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloadingForServiceWorker) return;
      reloadingForServiceWorker = true;
      window.location.reload();
    });

    window.addEventListener('load', async () => {
      try {
        if (isLocalDev()) {
          const changed = await clearLocalDevCaches();
          const reloadKey = 'chaos-rush-dev-cache-cleared';

          if (changed && sessionStorage.getItem(reloadKey) !== '1') {
            sessionStorage.setItem(reloadKey, '1');
            window.location.reload();
          }
          return;
        }

        const registration = await navigator.serviceWorker.register('./sw.js');
        registration.update?.();
      } catch (error) {
        console.warn('PWA nao registrado:', error);
      }
    });
  }

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event;
    showInstallButton();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    const button = document.getElementById(INSTALL_BUTTON_ID);
    if (button) button.hidden = true;
  });

  ensureInstallButton();
  ensureRotateHint();
  bindLandscapeLock();
})();
