import { render } from 'preact';
import { App } from './App';
import { needRefresh, offlineReady, setUpdateHandler } from './state/pwa';
import { flushSettings, initApp, toast, welcomeVisible } from './state/store';
import './styles/global.css';

// El registro del service worker se hace en tiempo ocioso: no bloquea el
// arranque. Las actualizaciones se avisan y el usuario decide cuándo aplicarlas
// para no interrumpir un ticket a medio escribir.
function registerPwa(): void {
  const UPDATE_CHECK_MS = 60 * 60 * 1000;
  void import('virtual:pwa-register').then(({ registerSW }) => {
    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        needRefresh.value = true;
      },
      onOfflineReady() {
        offlineReady.value = true;
        // Durante la bienvenida el aviso taparía el diseño de inicio.
        if (!welcomeVisible.value) {
          toast('Voltio está listo para funcionar sin conexión.', 'success', 3400);
        }
      },
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        const check = () => {
          if (navigator.onLine && !registration.installing) void registration.update();
        };
        window.setInterval(check, UPDATE_CHECK_MS);
        window.addEventListener('online', check);
      },
    });
    setUpdateHandler(updateSW);
  });
}

if (typeof window.requestIdleCallback === 'function') {
  window.requestIdleCallback(registerPwa, { timeout: 3000 });
} else {
  window.setTimeout(registerPwa, 1500);
}

window.addEventListener('pagehide', () => {
  // Intento best-effort de volcar ajustes pendientes al cerrar.
  void flushSettings();
});

render(<App />, document.getElementById('root')!);
void initApp();
