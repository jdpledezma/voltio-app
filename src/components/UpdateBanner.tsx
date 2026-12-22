import { useState } from 'preact/hooks';
import { applyUpdate, dismissUpdate, needRefresh } from '../state/pwa';
import { flushBeforeReload } from '../state/store';

export function UpdateBanner() {
  const [updating, setUpdating] = useState(false);
  if (!needRefresh.value) return null;

  async function updateNow() {
    if (updating) return;
    setUpdating(true);
    await flushBeforeReload();
    await applyUpdate();
  }

  return (
    <div class="update-banner" role="status" aria-live="polite">
      <span class="update-copy">
        <strong>Nueva versión disponible</strong>
        <span>Tu trabajo se guarda antes de actualizar. Puedes hacerlo ahora.</span>
      </span>
      <div class="update-actions">
        <button
          type="button"
          class="btn btn-sm btn-ghost-light"
          disabled={updating}
          onClick={dismissUpdate}
        >
          Después
        </button>
        <button
          type="button"
          class="btn btn-sm btn-action"
          disabled={updating}
          onClick={() => {
            void updateNow();
          }}
        >
          {updating ? 'Actualizando…' : 'Actualizar'}
        </button>
      </div>
    </div>
  );
}
