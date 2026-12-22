import { openSettings } from '../state/store';
import { IconSettings } from './Icons';
import { VoltioLogo } from './Logo';

export function Header() {
  return (
    <header class="topbar">
      <div class="topbar-inner">
        <VoltioLogo />
        <button type="button" class="icon-btn" aria-label="Ajustes" onClick={openSettings}>
          <IconSettings size={20} />
        </button>
      </div>
    </header>
  );
}
