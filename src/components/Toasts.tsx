import { dismissToast, toasts } from '../state/store';

export function Toasts() {
  return (
    <div class="toasts" aria-live="polite">
      {toasts.value.map((t) => (
        <div
          key={t.id}
          class={`toast toast--${t.kind}${t.action ? ' toast--action' : ''}`}
          role={t.kind === 'error' ? 'alert' : 'status'}
        >
          <span class="toast-msg">{t.message}</span>
          {t.action && (
            <button
              type="button"
              class="toast-action"
              onClick={() => {
                t.action?.onClick();
                dismissToast(t.id);
              }}
            >
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
