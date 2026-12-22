import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useDialogFocus, useScrollLock } from '../lib/dialog';
import { normalizeText } from '../lib/text';
import type { Material, MaterialUnit } from '../lib/types';
import {
  addCustomMaterial,
  dismissOverlay,
  selectedMaterials,
  setMaterialQty,
  settings,
  tickets,
  toast,
} from '../state/store';
import { IconCheck, IconMinus, IconPlus, IconSearch, IconX } from './Icons';

function QtyStepper({
  name,
  qty,
  onChange,
}: {
  name: string;
  qty: number;
  onChange: (qty: number) => void;
}) {
  // Mientras se edita permitimos vaciar el campo sin que la fila desaparezca.
  const [draft, setDraft] = useState<string | null>(null);

  useEffect(() => {
    setDraft(null);
  }, [qty]);

  const shown = draft ?? (qty > 0 ? String(qty) : '');

  return (
    <div class="stepper" role="group" aria-label={`Cantidad de ${name}`}>
      <button
        type="button"
        class="step-btn"
        aria-label={`Quitar uno de ${name}`}
        onClick={() => onChange(qty - 1)}
      >
        <IconMinus size={18} />
      </button>
      <input
        class="step-input"
        type="text"
        inputmode="numeric"
        pattern="[0-9]*"
        autocomplete="off"
        aria-label={`Cantidad de ${name}`}
        value={shown}
        placeholder="0"
        onFocus={(event) => event.currentTarget.select()}
        onInput={(event) => {
          const digits = (event.currentTarget.value || '').replace(/[^\d]/g, '').slice(0, 5);
          setDraft(digits);
          if (!digits) return;
          const parsed = parseInt(digits, 10);
          if (parsed > 0) onChange(parsed);
          else onChange(0);
        }}
        onBlur={() => {
          if (draft === '') onChange(0);
          setDraft(null);
        }}
      />
      <button
        type="button"
        class="step-btn step-plus"
        aria-label={`Agregar uno de ${name}`}
        onClick={() => onChange(qty + 1)}
      >
        <IconPlus size={18} />
      </button>
    </div>
  );
}

export function MaterialModal() {
  const [query, setQuery] = useState('');
  const [customCode, setCustomCode] = useState('');
  const [customName, setCustomName] = useState('');
  const [customUnit, setCustomUnit] = useState<MaterialUnit>('u');
  const sheetRef = useRef<HTMLDivElement>(null);
  const close = () => dismissOverlay('material');
  useScrollLock();
  useDialogFocus(sheetRef, { onEscape: close });

  const catalog = settings.value.catalog;
  const selected = selectedMaterials.value;

  const usage = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ticket of tickets.value) {
      for (const material of ticket.materials) {
        counts.set(material.code, (counts.get(material.code) ?? 0) + 1);
      }
    }
    return counts;
  }, [tickets.value]);

  // Catálogo + materiales ya seleccionados que se quitaron de Ajustes.
  const known = new Set(catalog.map((m) => m.code));
  const extras: Material[] = [];
  for (const m of Object.values(selected)) {
    if (!known.has(m.code)) extras.push({ code: m.code, name: m.name, unit: m.unit });
  }
  // Los más usados primero: en campo casi siempre se repiten los mismos materiales.
  const all = [...catalog, ...extras].sort(
    (a, b) =>
      (usage.get(b.code) ?? 0) - (usage.get(a.code) ?? 0) ||
      a.name.localeCompare(b.name, 'es'),
  );

  const q = normalizeText(query);
  const filtered = q
    ? all.filter((m) => normalizeText(m.name).includes(q) || normalizeText(m.code).includes(q))
    : all;

  const count = Object.values(selected).filter((m) => m.qty > 0).length;

  function submitCustom(event: Event) {
    event.preventDefault();
    if (!customCode.trim() || !customName.trim()) {
      toast('Escribe el código y el nombre del material.', 'error');
      return;
    }
    if (addCustomMaterial(customCode, customName, customUnit)) {
      toast('Material agregado a este ticket.', 'success', 2200);
      setCustomCode('');
      setCustomName('');
      setCustomUnit('u');
      setQuery(customCode.trim());
    }
  }

  return (
    <div
      class="modal-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        class="sheet mat-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mat-title"
        ref={sheetRef}
      >
        <div class="sheet-handle" aria-hidden="true" />
        <header class="sheet-head">
          <div>
            <p class="sheet-kicker">Consumo del ticket</p>
            <h2 id="mat-title" class="sheet-title">
              Materiales usados
            </h2>
            <p class="sheet-sub">
              {count > 0
                ? `${count} material${count === 1 ? '' : 'es'} seleccionado${count === 1 ? '' : 's'}`
                : 'Toca un material para sumar una unidad'}
            </p>
          </div>
          <button type="button" class="icon-btn" aria-label="Cerrar materiales" onClick={close}>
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
            data-autofocus
            onInput={(event) => setQuery(event.currentTarget.value)}
          />
        </div>

        <details class="mat-custom">
          <summary>¿Código fuera del catálogo? Agregar manualmente</summary>
          <form class="mat-custom-form" onSubmit={submitCustom}>
            <div class="grid-2">
              <label class="field">
                <span class="field-label">Código</span>
                <input
                  class="input"
                  value={customCode}
                  placeholder="Ej: MAT-001"
                  autocomplete="off"
                  autocapitalize="characters"
                  onInput={(event) => setCustomCode(event.currentTarget.value)}
                />
              </label>
              <label class="field">
                <span class="field-label">Unidad</span>
                <select
                  class="input"
                  value={customUnit}
                  onChange={(event) =>
                    setCustomUnit(event.currentTarget.value === 'm' ? 'm' : 'u')
                  }
                >
                  <option value="u">Unidad</option>
                  <option value="m">Metros</option>
                </select>
              </label>
            </div>
            <label class="field">
              <span class="field-label">Nombre</span>
              <input
                class="input"
                value={customName}
                placeholder="Nombre del material"
                autocomplete="off"
                onInput={(event) => setCustomName(event.currentTarget.value)}
              />
            </label>
            <button type="submit" class="btn btn-outline btn-sm">
              <IconPlus size={16} />
              Agregar a este ticket
            </button>
          </form>
        </details>

        <div class="mat-list">
          {filtered.length === 0 ? (
            <p class="mat-empty">Sin resultados para “{query.trim()}”. Puedes agregarlo manualmente.</p>
          ) : (
            filtered.map((m) => {
              const qty = selected[m.code]?.qty ?? 0;
              const info = (
                <span class="mat-info">
                  <span class="mat-name">{m.name}</span>
                  <span class="mat-code">
                    {m.code} · {m.unit === 'm' ? 'metros' : 'unidad'}
                    {usage.get(m.code) ? ` · usado ${usage.get(m.code)}×` : ''}
                  </span>
                </span>
              );
              return (
                <div key={m.code} class={`mat-row ${qty > 0 ? 'is-selected' : ''}`}>
                  {qty > 0 ? (
                    <>
                      <div class="mat-info-wrap">{info}</div>
                      <QtyStepper
                        name={m.name}
                        qty={qty}
                        onChange={(value) => setMaterialQty(m.code, value)}
                      />
                    </>
                  ) : (
                    <button
                      type="button"
                      class="mat-main"
                      aria-label={`Agregar ${m.name}`}
                      onClick={() => setMaterialQty(m.code, 1)}
                    >
                      {info}
                      <span class="mat-add" aria-hidden="true">
                        <IconPlus size={16} />
                        <span>Sumar</span>
                      </span>
                    </button>
                  )}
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
          <button type="button" class="btn btn-action" onClick={close}>
            <IconCheck size={18} />
            Listo{count > 0 ? ` (${count})` : ''}
          </button>
        </footer>
      </div>
    </div>
  );
}
