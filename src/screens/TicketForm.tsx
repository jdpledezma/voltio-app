import { useState } from 'preact/hooks';
import type { TicketFields } from '../lib/types';
import {
  collectMaterials,
  editingId,
  form,
  generateTicket,
  handleExtractData,
  handlePasteFromClipboard,
  parsedFields,
  rawText,
  resetForm,
  setField,
  settings,
  tipoFallaOther,
} from '../state/store';
import { IconBox, IconChevronDown, IconChevronRight, IconExtract, IconPaste } from '../components/Icons';
import { MaterialModal } from '../components/MaterialModal';

export function TicketForm() {
  const [modalOpen, setModalOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const f = form.value;
  const options = settings.value.faultTypes;
  const curFault = f.tipoFalla;
  const faultInList = options.includes(curFault);
  const isOther = tipoFallaOther.value || (curFault !== '' && !faultInList);
  const selectValue = isOther ? '__otro' : faultInList ? curFault : '';
  const selectedList = collectMaterials();

  const hl = (key: keyof TicketFields) =>
    parsedFields.value.has(key) ? 'input is-detected' : 'input';
  const hasEquipo =
    Boolean(f.marcaOnu || f.modeloOnu || f.marcaRouter || f.modeloRouter) ||
    parsedFields.value.has('marcaOnu') ||
    parsedFields.value.has('modeloOnu') ||
    parsedFields.value.has('marcaRouter') ||
    parsedFields.value.has('modeloRouter');
  const equipoCount = [f.marcaOnu, f.modeloOnu, f.marcaRouter, f.modeloRouter].filter(Boolean)
    .length;

  function onFaultChange(event: Event) {
    const value = (event.currentTarget as HTMLSelectElement).value;
    if (value === '__otro') {
      tipoFallaOther.value = true;
      setField('tipoFalla', '');
    } else {
      tipoFallaOther.value = false;
      setField('tipoFalla', value);
    }
  }

  function setIptv(value: 'si' | 'no') {
    setField('iptv', form.value.iptv === value ? '' : value);
  }

  async function onSubmit(event: Event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const ok = await generateTicket();
      if (ok) window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div class="screen">
        <div class="screen-head">
          <h1 class="screen-title">{editingId.value ? 'Editar ticket' : 'Nuevo ticket'}</h1>
        </div>

        <form class="form" onSubmit={onSubmit}>
          {editingId.value && (
            <div class="edit-banner" role="status">
              <span>
                Editando <strong>{f.ticket || 'sin número'}</strong>
              </span>
              <button type="button" class="link-btn" onClick={resetForm}>
                Cancelar
              </button>
            </div>
          )}

          <div class="intake-box">
            <label class="field">
              <span class="field-label">Reporte crudo</span>
              <textarea
                class="input raw-textarea"
                rows={4}
                placeholder="Pega el mensaje de WhatsApp o los logs del sistema..."
                value={rawText.value}
                onInput={(e) => {
                  rawText.value = e.currentTarget.value;
                }}
              />
            </label>
            <div class="raw-actions">
              <button
                type="button"
                class="btn btn-outline btn-paste"
                onClick={() => {
                  void handlePasteFromClipboard();
                }}
              >
                <IconPaste size={18} />
                Pegar
              </button>
              <button
                type="button"
                class="btn btn-primary btn-extract"
                onClick={() => handleExtractData()}
              >
                <IconExtract size={18} />
                Extraer datos
              </button>
            </div>
          </div>

        <section class="section" aria-labelledby="sec-cliente">
          <h2 class="section-title" id="sec-cliente">
            Cliente
          </h2>
          <div class="grid-2">
            <label class="field">
              <span class="field-label">Nombre</span>
              <input
                class={hl('cliente')}
                type="text"
                placeholder="Ej: Juan Pérez"
                autocomplete="off"
                autocapitalize="words"
                value={f.cliente}
                onInput={(e) => setField('cliente', e.currentTarget.value)}
              />
            </label>
            <label class="field">
              <span class="field-label">Contrato</span>
              <input
                class={hl('contrato')}
                type="text"
                placeholder="CO-00000"
                autocomplete="off"
                autocapitalize="characters"
                value={f.contrato}
                onInput={(e) => setField('contrato', e.currentTarget.value)}
              />
            </label>
          </div>
          <label class="field">
            <span class="field-label">N° de ticket</span>
            <input
              class={hl('ticket')}
              type="text"
              placeholder="Ej: GT45821"
              autocomplete="off"
              autocapitalize="characters"
              value={f.ticket}
              onInput={(e) => setField('ticket', e.currentTarget.value)}
            />
          </label>
          <label class="field">
            <span class="field-label">Coordenadas</span>
            <input
              class={hl('coordenadas')}
              type="text"
              placeholder="Latitud, longitud"
              autocomplete="off"
              value={f.coordenadas}
              onInput={(e) => setField('coordenadas', e.currentTarget.value)}
            />
          </label>
        </section>

        <section class="section" aria-labelledby="sec-red">
          <h2 class="section-title" id="sec-red">
            Red
          </h2>
          <div class="grid-2">
            <label class="field">
              <span class="field-label">NAP</span>
              <input
                class={hl('nap')}
                type="text"
                placeholder="TSFA_NAP_..."
                autocomplete="off"
                autocapitalize="characters"
                value={f.nap}
                onInput={(e) => setField('nap', e.currentTarget.value)}
              />
            </label>
            <label class="field">
              <span class="field-label">Puerto</span>
              <input
                class={hl('puerto')}
                type="text"
                inputmode="numeric"
                placeholder="Ej: 8"
                autocomplete="off"
                value={f.puerto}
                onInput={(e) => setField('puerto', e.currentTarget.value)}
              />
            </label>
          </div>
          <label class="field">
            <span class="field-label">Marquilla / Serial Drop</span>
            <input
              class={hl('marquilla')}
              type="text"
              placeholder="Código de marquilla o serial drop"
              autocomplete="off"
              autocapitalize="characters"
              value={f.marquilla}
              onInput={(e) => setField('marquilla', e.currentTarget.value)}
            />
          </label>
        </section>

        <details class="disclosure disclosure-section" open={hasEquipo || undefined}>
          <summary class="disclosure-summary">
            <span>Equipo</span>
            <span class="disclosure-meta">
              {equipoCount > 0 ? `${equipoCount} de 4` : 'Opcional'}
              <IconChevronRight size={18} class="disclosure-chevron" />
            </span>
          </summary>
          <div class="disclosure-body">
            <div class="grid-2">
              <label class="field">
                <span class="field-label">Marca ONU</span>
                <input
                  class={hl('marcaOnu')}
                  type="text"
                  placeholder="Ej: Huawei"
                  autocomplete="off"
                  autocapitalize="words"
                  value={f.marcaOnu}
                  onInput={(e) => setField('marcaOnu', e.currentTarget.value)}
                />
              </label>
              <label class="field">
                <span class="field-label">Modelo ONU</span>
                <input
                  class={hl('modeloOnu')}
                  type="text"
                  placeholder="Ej: HG8310M"
                  autocomplete="off"
                  autocapitalize="characters"
                  value={f.modeloOnu}
                  onInput={(e) => setField('modeloOnu', e.currentTarget.value)}
                />
              </label>
              <label class="field">
                <span class="field-label">Marca Router</span>
                <input
                  class={hl('marcaRouter')}
                  type="text"
                  placeholder="Ej: TP-Link"
                  autocomplete="off"
                  autocapitalize="words"
                  value={f.marcaRouter}
                  onInput={(e) => setField('marcaRouter', e.currentTarget.value)}
                />
              </label>
              <label class="field">
                <span class="field-label">Modelo Router</span>
                <input
                  class={hl('modeloRouter')}
                  type="text"
                  placeholder="Ej: Archer C6"
                  autocomplete="off"
                  autocapitalize="characters"
                  value={f.modeloRouter}
                  onInput={(e) => setField('modeloRouter', e.currentTarget.value)}
                />
              </label>
            </div>
          </div>
        </details>

        <section class="section" aria-labelledby="sec-falla">
          <h2 class="section-title" id="sec-falla">
            Falla
          </h2>
          <label class="field">
            <span class="field-label">Tipo de falla</span>
            <span class="select-wrap">
              <select
                class={`${hl('tipoFalla')} select`}
                value={selectValue}
                onChange={onFaultChange}
              >
                <option value="" disabled>
                  Seleccionar tipo de falla
                </option>
                {options.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
                <option value="__otro">Otro (escribir)</option>
              </select>
              <IconChevronDown size={18} />
            </span>
          </label>
          {isOther && (
            <label class="field">
              <span class="field-label">¿Cuál falla?</span>
              <input
                class={hl('tipoFalla')}
                type="text"
                placeholder="Escribe el tipo de falla"
                autocomplete="off"
                autocapitalize="sentences"
                value={f.tipoFalla}
                onInput={(e) => setField('tipoFalla', e.currentTarget.value)}
              />
            </label>
          )}
          <label class="field">
            <span class="field-label">Observación</span>
            <textarea
              class={hl('observacion')}
              rows={3}
              placeholder="Detalles del reporte del cliente"
              value={f.observacion}
              onInput={(e) => setField('observacion', e.currentTarget.value)}
            />
          </label>
        </section>

        <section class="section" aria-labelledby="sec-trabajo">
          <h2 class="section-title" id="sec-trabajo">
            Trabajo realizado
          </h2>
          <label class="field">
            <span class="field-label">Retorno (dBm)</span>
            <input
              class={hl('retorno')}
              type="text"
              inputmode="decimal"
              placeholder="Ej: -21.5 dBm"
              autocomplete="off"
              value={f.retorno}
              onInput={(e) => setField('retorno', e.currentTarget.value)}
            />
          </label>
          <label class="field">
            <span class="field-label">Correctivos aplicados</span>
            <textarea
              class={hl('correctivos')}
              rows={3}
              placeholder="Describe el trabajo realizado"
              value={f.correctivos}
              onInput={(e) => setField('correctivos', e.currentTarget.value)}
            />
          </label>
          <div class="grid-2">
            <div class="field" role="group" aria-labelledby="lbl-iptv">
              <span class="field-label" id="lbl-iptv">
                IPTV
              </span>
              <div class={`seg-inline${parsedFields.value.has('iptv') ? ' is-detected' : ''}`}>
                <button
                  type="button"
                  class={`seg-inline-btn ${f.iptv === 'si' ? 'is-active' : ''}`}
                  aria-pressed={f.iptv === 'si'}
                  onClick={() => setIptv('si')}
                >
                  Sí
                </button>
                <button
                  type="button"
                  class={`seg-inline-btn ${f.iptv === 'no' ? 'is-active' : ''}`}
                  aria-pressed={f.iptv === 'no'}
                  onClick={() => setIptv('no')}
                >
                  No
                </button>
              </div>
            </div>
            <label class="field">
              <span class="field-label">Técnicos</span>
              <input
                class={hl('tecnicos')}
                type="text"
                placeholder="Ej: Carlos Pérez"
                autocomplete="off"
                autocapitalize="words"
                value={f.tecnicos}
                onInput={(e) => setField('tecnicos', e.currentTarget.value)}
              />
            </label>
          </div>
        </section>

        <section class="section" aria-labelledby="sec-materiales">
          <h2 class="section-title" id="sec-materiales">
            Materiales usados
          </h2>
          <button
            type="button"
            class="btn btn-outline btn-block btn-mats"
            onClick={() => setModalOpen(true)}
          >
            <IconBox size={20} />
            <span>Seleccionar materiales</span>
            {selectedList.length > 0 && (
              <span class="count-badge" aria-label={`${selectedList.length} materiales seleccionados`}>
                {selectedList.length}
              </span>
            )}
          </button>
          {selectedList.length > 0 && (
            <ul class="group-list selected-mats" aria-label="Materiales seleccionados">
              {selectedList.map((m) => (
                <li key={m.code}>
                  <span class="sm-name">{m.name}</span>
                  <span class="sm-qty">
                    {m.qty} {m.unit}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <button type="submit" class="btn btn-primary btn-generate" disabled={busy}>
          {editingId.value ? 'Guardar cambios' : 'Generar reporte'}
        </button>
      </form>
      </div>

      {modalOpen && <MaterialModal onClose={() => setModalOpen(false)} />}
    </>
  );
}
