import { useEffect, useState } from 'preact/hooks';
import { normalizeText } from '../lib/text';
import type { Material } from '../lib/types';
import { selectedMaterials, setMaterialQty, settings } from '../state/store';
import { IconMinus, IconPlus, IconSearch, IconX } from './Icons';

function QtyStepper({
  name,
  qty,
  onChange,
}: {
  name: string;
  qty: number;
  onChange: (qty: number) => void;
}) {
  return (
    <div class="stepper" role="group" aria-label={`Cantidad de ${name}`}>
      <button
        type="button"
        class="step-btn"
        aria-label={`Quitar uno de ${name}`}
        disabled={qty <= 0}
        onClick={() => onChange(qty - 1)}
      >
        <IconMinus size={16} />
      </button>
      <input
        class="step-input"
        type="text"
        inputmode="numeric"
        pattern="[0-9]*"
        autocomplete="off"
        aria-label={`Cantidad de ${name}`}
        value={qty > 0 ? String(qty) : ''}
        placeholder="0"
        onFocus={(e) => e.currentTarget.select()}
        onInput={(e) => {
          const digits = (e.currentTarget.value || '').replace(/[^\d]/g, '').slice(0, 5);
          onChange(digits ? parseInt(digits, 10) : 0);
        }}
      />
      <button
        type="button"
        class="step-btn step-plus"
        aria-label={`Agregar uno de ${name}`}
        onClick={() => onChange(qty + 1)}
      >
        <IconPlus size={16} />
      </button>
    </div>
  );
}

export function MaterialModal({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  const catalog = settings.value.catalog;
  const selected = selectedMaterials.value;

  // Materiales del catálogo + los que ya estaban seleccionados aunque se hayan quitado del catálogo
  const known = new Set(catalog.map((m) => m.code));
  const extras: Material[] = [];
  for (const m of Object.values(selected)) {
    if (!known.has(m.code)) extras.push({ code: m.code, name: m.name, unit: m.unit });
  }
  const all = [...catalog, ...extras];

  const q = normalizeText(query);
  const filtered = q
    ? all.filter(
        (m) => normalizeText(m.name).includes(q) || normalizeText(m.code).includes(q),
      )
    : all;

  const count = Object.values(selected).filter((m) => m.qty > 0).length;

  return (
    <div
      class="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="mat-title">
        <div class="sheet-handle" aria-hidden="true" />
        <header class="sheet-head">
          <div>
            <h2 id="mat-title" class="sheet-title">
              Materiales usados
            </h2>
            <p class="sheet-sub">
              {count > 0
                ? `${count} material${count === 1 ? '' : 'es'} seleccionado${count === 1 ? '' : 's'}`
                : 'Toca + para agregar cantidades'}
            </p>
          </div>
          <button type="button" class="icon-btn" aria-label="Cerrar" onClick={onClose}>
            <IconX />
          </button>
        </header>

        <div class="search-wrap">
          <IconSearch size={20} />
          <input
            class="search-input"
            type="search"
            placeholder="Buscar material o código..."
            aria-label="Buscar material"
            value={query}
            onInput={(e) => setQuery(e.currentTarget.value)}
          />
        </div>

        <div class="mat-list">
          {filtered.length === 0 ? (
            <p class="mat-empty">Sin resultados para “{query.trim()}”.</p>
          ) : (
            filtered.map((m) => {
              const qty = selected[m.code]?.qty ?? 0;
              return (
                <div key={m.code} class={`mat-row ${qty > 0 ? 'is-selected' : ''}`}>
                  <div class="mat-info">
                    <span class="mat-name">{m.name}</span>
                    <span class="mat-code">
                      {m.code} · {m.unit === 'm' ? 'metros' : 'unidad'}
                    </span>
                  </div>
                  <QtyStepper
                    name={m.name}
                    qty={qty}
                    onChange={(value) => setMaterialQty(m.code, value)}
                  />
                </div>
              );
            })
          )}
        </div>

        <footer class="sheet-foot">
          {count > 0 && (
            <button
              type="button"
              class="btn btn-ghost"
              onClick={() => {
                selectedMaterials.value = {};
              }}
            >
              Limpiar
            </button>
          )}
          <button type="button" class="btn btn-primary" onClick={onClose}>
            Listo{count > 0 ? ` (${count})` : ''}
          </button>
        </footer>
      </div>
    </div>
  );
}
