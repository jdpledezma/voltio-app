import { useEffect, useRef } from 'preact/hooks';

type ElementRef = { current: HTMLElement | null };

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function focusableIn(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => !el.hasAttribute('hidden') && el.getAttribute('aria-hidden') !== 'true' && el.offsetParent !== null,
  );
}

interface DialogOptions {
  onEscape?: () => void;
  /** Desactiva el cierre con Escape (p. ej. confirmaciones que gestionan su propio teclado). */
  disableEscape?: boolean;
}

/**
 * Gestión de foco para diálogos y hojas:
 * - mueve el foco al primer control útil,
 * - lo atrapa con Tab/Shift+Tab,
 * - hace inerte el fondo,
 * - lo restaura al cerrar.
 */
export function useDialogFocus(
  containerRef: ElementRef,
  options: DialogOptions = {},
): void {
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const background = Array.from(
      document.querySelectorAll<HTMLElement>('.topbar, .main, .bottomnav'),
    );
    for (const el of background) el.setAttribute('inert', '');

    const initial =
      container.querySelector<HTMLElement>('[data-autofocus]') ??
      focusableIn(container)[0] ??
      container;
    if (!container.hasAttribute('tabindex') && initial === container) {
      container.setAttribute('tabindex', '-1');
    }
    window.requestAnimationFrame(() => {
      if (!container.isConnected) return;
      // Si otro diálogo anidado ya movió el foco dentro, no lo robamos.
      const active = document.activeElement;
      if (active instanceof HTMLElement && active !== container && container.contains(active)) {
        return;
      }
      initial.focus({ preventScroll: true });
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !optionsRef.current.disableEscape) {
        if (optionsRef.current.onEscape) {
          event.preventDefault();
          event.stopPropagation();
          optionsRef.current.onEscape();
        }
        return;
      }
      if (event.key !== 'Tab') return;
      const items = focusableIn(container);
      if (!items.length) {
        event.preventDefault();
        container.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === container || !container.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !container.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      for (const el of background) el.removeAttribute('inert');
      if (previous && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, [containerRef]);
}

let scrollLocks = 0;

/** Bloquea el scroll del documento mientras un overlay está montado. */
export function useScrollLock(): void {
  useEffect(() => {
    scrollLocks += 1;
    document.body.classList.add('scroll-locked');
    return () => {
      scrollLocks = Math.max(0, scrollLocks - 1);
      if (scrollLocks === 0) document.body.classList.remove('scroll-locked');
    };
  }, []);
}
