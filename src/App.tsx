import { useEffect } from 'preact/hooks';
import { BottomNav } from './components/BottomNav';
import { Header } from './components/Header';
import { Toasts } from './components/Toasts';
import { UpdateBanner } from './components/UpdateBanner';
import { VoltioMark } from './components/Logo';
import { lazyComponent } from './lib/lazy';
import { HistoryScreen } from './screens/HistoryScreen';
import { MaterialsScreen } from './screens/MaterialsScreen';
import { TicketForm } from './screens/TicketForm';
import {
  detailTicket,
  materialModalOpen,
  parseReview,
  ready,
  retryInit,
  settingsVisible,
  setupInstallPrompt,
  storageError,
  tab,
  welcomeVisible,
} from './state/store';

// Las capas que no se ven al arrancar se cargan bajo demanda (y quedan precacheadas).
const SettingsScreen = lazyComponent<{}>(() =>
  import('./components/SettingsScreen').then((m) => m.SettingsScreen),
);
const TicketDetail = lazyComponent<{}>(() =>
  import('./components/TicketDetail').then((m) => m.TicketDetail),
);
const MaterialModal = lazyComponent<{}>(() =>
  import('./components/MaterialModal').then((m) => m.MaterialModal),
);
const ParseReview = lazyComponent<{}>(() =>
  import('./components/ParseReview').then((m) => m.ParseReview),
);
const Welcome = lazyComponent<{}>(() =>
  import('./components/Welcome').then((m) => m.Welcome),
);

export function App() {
  useEffect(() => setupInstallPrompt(), []);

  if (storageError.value) {
    return (
      <div class="fatal-screen" role="alert">
        <VoltioMark size={40} />
        <p class="fatal-kicker">ALMACENAMIENTO NO DISPONIBLE</p>
        <h1>No pudimos abrir tus datos</h1>
        <p>{storageError.value}</p>
        <button type="button" class="btn btn-action btn-block" onClick={retryInit}>
          Reintentar
        </button>
        <p class="fatal-help">
          Si el problema continúa, revisa que el navegador permita almacenamiento para este sitio o
          abre Voltio sin modo privado.
        </p>
      </div>
    );
  }

  if (!ready.value) {
    return (
      <div class="boot" role="status" aria-live="polite">
        <VoltioMark size={40} />
        <span class="boot-word">VOLTIO</span>
        <span class="boot-label">Cargando datos locales…</span>
      </div>
    );
  }

  return (
    <div class="app">
      <Header />
      <main class="main">
        <div hidden={tab.value !== 'inicio'}>
          <TicketForm />
        </div>
        <div hidden={tab.value !== 'materiales'}>
          <MaterialsScreen />
        </div>
        <div hidden={tab.value !== 'historial'}>
          <HistoryScreen />
        </div>
      </main>
      <BottomNav />
      {detailTicket.value && <TicketDetail />}
      {settingsVisible.value && <SettingsScreen />}
      {materialModalOpen.value && <MaterialModal />}
      {parseReview.value && <ParseReview />}
      {welcomeVisible.value && <Welcome />}
      <UpdateBanner />
      <Toasts />
    </div>
  );
}
