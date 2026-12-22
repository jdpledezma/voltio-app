import { signal } from '@preact/signals';
import type { ComponentType } from 'preact';

/**
 * Carga diferida mínima, sin `preact/compat`: el módulo se importa la primera
 * vez que el componente se monta y, mientras tanto, no renderiza nada.
 * Los chunks quedan en el precache del service worker, así que también
 * funcionan sin conexión.
 */
export function lazyComponent<P extends object = {}>(
  loader: () => Promise<ComponentType<P>>,
): ComponentType<P> {
  const loaded = signal<ComponentType<P> | null>(null);
  let started = false;

  return function Lazy(props: P) {
    if (!started) {
      started = true;
      void loader()
        .then((component) => {
          loaded.value = component;
        })
        .catch(() => {
          // Permite reintentar si el chunk no estaba disponible.
          started = false;
        });
    }
    const Component = loaded.value;
    return Component ? <Component {...props} /> : null;
  };
}
