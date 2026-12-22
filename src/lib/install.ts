export type InstallPlatform = 'standalone' | 'ios' | 'other';

/** Detecta si la app ya está instalada o si conviene mostrar la guía de iOS. */
export function detectInstallPlatform(): InstallPlatform {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'other';
  const nav = navigator as Navigator & { standalone?: boolean };
  const standalone =
    window.matchMedia?.('(display-mode: standalone)').matches === true || nav.standalone === true;
  if (standalone) return 'standalone';
  const ua = navigator.userAgent ?? '';
  const ios =
    /iphone|ipad|ipod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return ios ? 'ios' : 'other';
}
