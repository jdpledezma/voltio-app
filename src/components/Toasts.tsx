import { toasts } from '../state/store';

export function Toasts() {
  return (
    <div class="toasts" role="status" aria-live="polite">
      {toasts.value.map((t) => (
        <div key={t.id} class={`toast toast--${t.kind}`}>
          {t.message}
        </div>
      ))}
    </div>
  );
}
