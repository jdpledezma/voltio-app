import { signal } from '@preact/signals';

/** Hay una versión nueva esperando; no recargamos hasta que el usuario lo decida. */
export const needRefresh = signal(false);
export const offlineReady = signal(false);

let applyHandler: ((reloadPage?: boolean) => Promise<void>) | null = null;

export function setUpdateHandler(handler: (reloadPage?: boolean) => Promise<void>): void {
  applyHandler = handler;
}

export async function applyUpdate(): Promise<void> {
  needRefresh.value = false;
  if (applyHandler) await applyHandler(true);
  else window.location.reload();
}

export function dismissUpdate(): void {
  needRefresh.value = false;
}
