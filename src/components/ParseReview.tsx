import { useRef, useState } from 'preact/hooks';
import { useDialogFocus, useScrollLock } from '../lib/dialog';
import { FIELD_KEYS, type TicketFields } from '../lib/types';
import { closeParseReview, confirmParsedData, form, parseReview } from '../state/store';
import { IconCheck, IconX } from './Icons';

const FIELD_LABELS: Record<keyof TicketFields, string> = {
  ticket: 'N° de ticket',
  cliente: 'Cliente',
  contrato: 'Contrato',
  coordenadas: 'Coordenadas',
  nap: 'NAP',
  puerto: 'Puerto',
  marquilla: 'Marquilla / Serial Drop',
  marcaOnu: 'Marca ONU',
  modeloOnu: 'Modelo ONU',
  marcaRouter: 'Marca router',
  modeloRouter: 'Modelo router',
  tipoFalla: 'Tipo de falla',
  observacion: 'Observación',
  retorno: 'Retorno',
  correctivos: 'Correctivos aplicados',
  iptv: 'IPTV',
  tecnicos: 'Técnicos',
};

function displayValue(key: keyof TicketFields, value: string): string {
  if (key === 'iptv') return value === 'si' ? 'Sí' : value === 'no' ? 'No' : value;
  return value;
}

export function ParseReview() {
  const parsed = parseReview.value ?? {};
  const entries = FIELD_KEYS.filter((key) => String(parsed[key] ?? '').trim().length > 0).map(
    (key) => {
      const value = String(parsed[key] ?? '').trim();
      const label = FIELD_LABELS[key];
      const previous = String(form.value[key] ?? '').trim();
      return {
        key,
        label,
        value,
        previous,
        changes: previous.length > 0 && previous !== value,
      };
    },
  );
  const [included, setIncluded] = useState<Set<keyof TicketFields>>(
    () => new Set(entries.map((entry) => entry.key)),
  );
  const sheetRef = useRef<HTMLDivElement>(null);
  useScrollLock();
  useDialogFocus(sheetRef, { onEscape: closeParseReview });

  function toggle(key: keyof TicketFields) {
    const next = new Set(included);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setIncluded(next);
  }

  function apply() {
    const selected: Partial<TicketFields> = {};
    for (const entry of entries) {
      if (included.has(entry.key)) Object.assign(selected, { [entry.key]: entry.value });
    }
    confirmParsedData(selected);
  }

  return (
    <div
      class="modal-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) closeParseReview();
      }}
    >
      <div
        class="sheet review-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="review-title"
        ref={sheetRef}
      >
        <div class="sheet-handle" aria-hidden="true" />
        <header class="sheet-head">
          <div>
            <p class="sheet-kicker">Revisión antes de aplicar</p>
            <h2 id="review-title" class="sheet-title">
              Datos detectados
            </h2>
            <p class="sheet-sub">Desmarca lo que no quieras aplicar. Nada se guarda todavía.</p>
          </div>
          <button type="button" class="icon-btn" aria-label="Cerrar revisión" onClick={closeParseReview}>
            <IconX />
          </button>
        </header>

        <div class="review-list">
          {entries.map((entry) => {
            const checked = included.has(entry.key);
            return (
              <label key={entry.key} class={`review-row ${checked ? 'is-checked' : ''}`}>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggle(entry.key)}
                  aria-label={`Aplicar ${entry.label}`}
                />
                <span class="review-body">
                  <span class="review-label">{entry.label}</span>
                  <span class="review-value">{displayValue(entry.key, entry.value)}</span>
                  {entry.changes && (
                    <span class="review-change">
                      Reemplaza: <s>{displayValue(entry.key, entry.previous)}</s>
                    </span>
                  )}
                </span>
              </label>
            );
          })}
        </div>

        <footer class="sheet-foot">
          <button type="button" class="btn btn-outline" onClick={closeParseReview}>
            Cancelar
          </button>
          <button
            type="button"
            class="btn btn-action"
            disabled={included.size === 0}
            onClick={apply}
            data-autofocus
          >
            <IconCheck size={18} />
            Aplicar {included.size} campo{included.size === 1 ? '' : 's'}
          </button>
        </footer>
      </div>
    </div>
  );
}
