import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import { initApp } from './state/store';
import './styles/global.css';

// Registro del service worker con auto-actualización.
// Revisa si hay una versión nueva cada hora mientras la app sigue abierta.
const UPDATE_CHECK_MS = 60 * 60 * 1000;
registerSW({
  immediate: true,
  onRegisteredSW(_swUrl, registration) {
    if (!registration) return;
    window.setInterval(() => {
      if (navigator.onLine && !registration.installing) void registration.update();
    }, UPDATE_CHECK_MS);
  },
});

render(<App />, document.getElementById('root')!);
void initApp();
