import type { JSX } from 'preact';
import { switchTab, tab, type Tab } from '../state/store';
import {
  IconBox,
  IconBoxFilled,
  IconDocPlus,
  IconDocPlusFilled,
  IconHistory,
  IconHistoryFilled,
  type IconProps,
} from './Icons';

interface NavItem {
  id: Tab;
  label: string;
  Icon: (props: IconProps) => JSX.Element;
  ActiveIcon: (props: IconProps) => JSX.Element;
}

const ITEMS: NavItem[] = [
  { id: 'materiales', label: 'Materiales', Icon: IconBox, ActiveIcon: IconBoxFilled },
  { id: 'inicio', label: 'Nuevo', Icon: IconDocPlus, ActiveIcon: IconDocPlusFilled },
  { id: 'historial', label: 'Historial', Icon: IconHistory, ActiveIcon: IconHistoryFilled },
];

export function BottomNav() {
  const active = tab.value;
  return (
    <nav class="bottomnav" aria-label="Navegación principal">
      <div class="bottomnav-inner">
        {ITEMS.map(({ id, label, Icon, ActiveIcon }) => {
          const isActive = active === id;
          return (
            <button
              key={id}
              type="button"
              class={`nav-item ${isActive ? 'is-active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => switchTab(id)}
            >
              {isActive ? (
                <ActiveIcon key="active" size={22} />
              ) : (
                <Icon key="rest" size={22} />
              )}
              <span class="nav-label">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
