import type { JSX } from 'preact';
import { switchTab, tab, type Tab } from '../state/store';
import { IconBox, IconDocPlus, IconHistory, type IconProps } from './Icons';

interface NavItem {
  id: Tab;
  label: string;
  Icon: (props: IconProps) => JSX.Element;
}

const ITEMS: NavItem[] = [
  { id: 'materiales', label: 'Materiales', Icon: IconBox },
  { id: 'inicio', label: 'Nuevo', Icon: IconDocPlus },
  { id: 'historial', label: 'Historial', Icon: IconHistory },
];

export function BottomNav() {
  const active = tab.value;
  return (
    <nav class="bottomnav" aria-label="Navegación principal">
      <div class="bottomnav-inner">
        {ITEMS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            class={`nav-item ${active === id ? 'is-active' : ''}`}
            aria-current={active === id ? 'page' : undefined}
            onClick={() => switchTab(id)}
          >
            <Icon size={21} />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
