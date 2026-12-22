import { useEffect } from 'preact/hooks';
import { BottomNav } from './components/BottomNav';
import { Header } from './components/Header';
import { SettingsScreen } from './components/SettingsScreen';
import { TicketDetail } from './components/TicketDetail';
import { Toasts } from './components/Toasts';
import { Welcome } from './components/Welcome';
import { HistoryScreen } from './screens/HistoryScreen';
import { MaterialsScreen } from './screens/MaterialsScreen';
import { TicketForm } from './screens/TicketForm';
import {
  detailTicket,
  ready,
  settingsVisible,
  setupInstallPrompt,
  tab,
  welcomeVisible,
} from './state/store';

export function App() {
  useEffect(() => setupInstallPrompt(), []);

  if (!ready.value) {
    return <div class="boot" aria-busy="true" />;
  }

  return (
    <div class="app">
      <Header />
      <main class="main">
        {tab.value === 'inicio' && <TicketForm />}
        {tab.value === 'materiales' && <MaterialsScreen />}
        {tab.value === 'historial' && <HistoryScreen />}
      </main>
      <BottomNav />
      {detailTicket.value && <TicketDetail />}
      {settingsVisible.value && <SettingsScreen />}
      {welcomeVisible.value && <Welcome />}
      <Toasts />
    </div>
  );
}
