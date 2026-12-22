import { useState } from 'preact/hooks';
import type { TicketFields } from '../lib/types';
import {
  collectMaterials,
  copyGeneratedReport,
  editingId,
  form,
  formErrors,
  generateTicket,
  handleExtractData,
  handlePasteFromClipboard,
  lastGenerated,
  openMaterialModal,
  parsedFields,
  rawText,
  resetForm,
  setField,
  settings,
  shareGeneratedReport,
  startNewTicket,
  tipoFallaOther,
  type GeneratedInfo,
} from '../state/store';
import {
  IconBox,
  IconCheck,
  IconChevronDown,
  IconChevronRight,
  IconCopy,
  IconDocPlus,
  IconExtract,
  IconPaste,
  IconShare,
} from '../components/Icons';

function TicketSuccess({ info }: { info: GeneratedInfo }) {
  const { record } = info;
  return (
    <div class="screen success-screen">
      <div class="success-badge" aria-hidden="true">
        <IconCheck size={26} />
      </div>
      <p class="success-kicker">Guardado en este dispositivo</p>
      <h1 class="screen-title">
        {info.mode === 'updated' ? 'Cambios guardados' : 'Reporte listo'}
      </h1>
      <p class="success-sub">
        {record.ticket || 'Ticket sin número'} · {record.cliente || 'Sin cliente'}
        {info.copied ? ' · También quedó copiado al portapapeles.' : ''}
      </p>

      <div class="success-report">
        <div class="success-report-head">
          <span>Vista previa para WhatsApp</span>
          <span class="success-tag">Sin emojis</span>
        </div>
        <pre class="report-text">{info.report}</pre>
      </div>

      <div class="success-actions">
        <button
          type="button"
          class="btn btn-action btn-block btn-lg"
          onClick={() => {
            void shareGeneratedReport();
          }}
        >
          <IconShare size={19} />
          Compartir reporte
        </button>
        <div class="detail-actions-row">
          <button
            type="button"
            class="btn btn-outline"
            onClick={() => {
              void copyGeneratedReport();
            }}
          >
            <IconCopy size={18} />
            Copiar texto
          </button>
          <button type="button" class="btn btn-outline" onClick={startNewTicket}>
            <IconDocPlus size={18} />
            Nuevo ticket
          </button>
        </div>
      </div>
    </div>
  );
}

export function TicketForm() {
  const [busy, setBusy] = useState(false);
  const generated = lastGenerated.value;

  if (generated) return <TicketSuccess info={generated} />;

  const f = form.value;
  const options = settings.value.faultTypes;
  const curFault = f.tipoFalla;
  const faultInList = options.includes(curFault);
  const isOther = tipoFallaOther.value || (curFault !== '' && !faultInList);
  const selectValue = isOther ? '__otro' : faultInList ? curFault : '';
  const selectedList = collectMaterials();
  const errors = formErrors.value;

  const cls = (key: keyof TicketFields, base = 'input') => {
    const error = key === 'ticket' || key === 'cliente' ? errors[key] : undefined;
    return `${base}${parsedFields.value.has(key) ? ' is-detected' : ''}${error ? ' is-invalid' : ''}`;
  };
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
    <div class="screen">
      <div class="screen-head">
        <div>
          <p class="screen-kicker">{editingId.value ? 'Editando registro' : 'Parte de trabajo'}</p>
          <h1 class="screen-title">{editingId.value ? 'Editar ticket' : 'Nuevo ticket'}</h1>
        </div>
      </div>

      <form class="form" onSubmit={onSubmit} noValidate>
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
          <div class="intake-head">
            <span class="intake-step">01</span>
            <div>
              <strong>Captura el reporte</strong>
              <span>Pega el mensaje y extrae los campos. Podrás revisar antes de aplicar.</span>
            </div>
          </div>
          <label class="field">
            <span class="sr-only">Reporte crudo</span>
            <textarea
              class="input raw-textarea"
              rows={4}
              placeholder="Pega aquí el mensaje de WhatsApp o los logs del sistema..."
              value={rawText.value}
              onInput={(event) => {
                rawText.value = event.currentTarget.value;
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
              class="btn btn-action btn-extract"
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
                id="field-cliente"
                class={cls('cliente')}
                type="text"
                placeholder="Ej: Juan Pérez"
                autocomplete="off"
                autocapitalize="words"
                aria-invalid={errors.cliente ? 'true' : undefined}
                aria-describedby={errors.cliente ? 'err-cliente' : undefined}
                value={f.cliente}
                onInput={(event) => setField('cliente', event.currentTarget.value)}
              />
              {errors.cliente && (
                <span class="field-error" id="err-cliente">
                  {errors.cliente}
                </span>
              )}
            </label>
            <label class="field">
              <span class="field-label">Contrato</span>
              <input
                class={cls('contrato')}
                type="text"
                placeholder="CO-00000"
                autocomplete="off"
                autocapitalize="characters"
                spellcheck={false}
                value={f.contrato}
                onInput={(event) => setField('contrato', event.currentTarget.value)}
              />
            </label>
          </div>
          <label class="field">
            <span class="field-label">N° de ticket</span>
            <input
              id="field-ticket"
              class={cls('ticket')}
              type="text"
              placeholder="Ej: GT45821"
              autocomplete="off"
              autocapitalize="characters"
              spellcheck={false}
              aria-invalid={errors.ticket ? 'true' : undefined}
              aria-describedby={errors.ticket ? 'err-ticket' : undefined}
              value={f.ticket}
              onInput={(event) => setField('ticket', event.currentTarget.value)}
            />
            {errors.ticket && (
              <span class="field-error" id="err-ticket">
                {errors.ticket}
              </span>
            )}
          </label>
          <label class="field">
            <span class="field-label">Coordenadas</span>
            <input
              class={cls('coordenadas')}
              type="text"
              placeholder="Latitud, longitud"
              autocomplete="off"
              spellcheck={false}
              value={f.coordenadas}
              onInput={(event) => setField('coordenadas', event.currentTarget.value)}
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
                class={cls('nap')}
                type="text"
                placeholder="TSFA_NAP_..."
                autocomplete="off"
                autocapitalize="characters"
                spellcheck={false}
                value={f.nap}
                onInput={(event) => setField('nap', event.currentTarget.value)}
              />
            </label>
            <label class="field">
              <span class="field-label">Puerto</span>
              <input
                class={cls('puerto')}
                type="text"
                inputmode="numeric"
                placeholder="Ej: 8"
                autocomplete="off"
                value={f.puerto}
                onInput={(event) => setField('puerto', event.currentTarget.value)}
              />
            </label>
          </div>
          <label class="field">
            <span class="field-label">Marquilla / Serial Drop</span>
            <input
              class={cls('marquilla')}
              type="text"
              placeholder="Código de marquilla o serial drop"
              autocomplete="off"
              autocapitalize="characters"
              spellcheck={false}
              value={f.marquilla}
              onInput={(event) => setField('marquilla', event.currentTarget.value)}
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
                  class={cls('marcaOnu')}
                  type="text"
                  placeholder="Ej: Huawei"
                  autocomplete="off"
                  autocapitalize="words"
                  value={f.marcaOnu}
                  onInput={(event) => setField('marcaOnu', event.currentTarget.value)}
                />
              </label>
              <label class="field">
                <span class="field-label">Modelo ONU</span>
                <input
                  class={cls('modeloOnu')}
                  type="text"
                  placeholder="Ej: HG8310M"
                  autocomplete="off"
                  autocapitalize="characters"
                  spellcheck={false}
                  value={f.modeloOnu}
                  onInput={(event) => setField('modeloOnu', event.currentTarget.value)}
                />
              </label>
              <label class="field">
                <span class="field-label">Marca Router</span>
                <input
                  class={cls('marcaRouter')}
                  type="text"
                  placeholder="Ej: TP-Link"
                  autocomplete="off"
                  autocapitalize="words"
                  value={f.marcaRouter}
                  onInput={(event) => setField('marcaRouter', event.currentTarget.value)}
                />
              </label>
              <label class="field">
                <span class="field-label">Modelo Router</span>
                <input
                  class={cls('modeloRouter')}
                  type="text"
                  placeholder="Ej: Archer C6"
                  autocomplete="off"
                  autocapitalize="characters"
                  value={f.modeloRouter}
                  onInput={(event) => setField('modeloRouter', event.currentTarget.value)}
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
                class={`${cls('tipoFalla')} select`}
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
                class={cls('tipoFalla')}
                type="text"
                placeholder="Escribe el tipo de falla"
                autocomplete="off"
                autocapitalize="sentences"
                value={f.tipoFalla}
                onInput={(event) => setField('tipoFalla', event.currentTarget.value)}
              />
            </label>
          )}
          <label class="field">
            <span class="field-label">Observación</span>
            <textarea
              class={cls('observacion')}
              rows={3}
              placeholder="Detalles del reporte del cliente"
              value={f.observacion}
              onInput={(event) => setField('observacion', event.currentTarget.value)}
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
              class={cls('retorno')}
              type="text"
              inputmode="decimal"
              placeholder="Ej: -21.5 dBm"
              autocomplete="off"
              value={f.retorno}
              onInput={(event) => setField('retorno', event.currentTarget.value)}
            />
          </label>
          <label class="field">
            <span class="field-label">Correctivos aplicados</span>
            <textarea
              class={cls('correctivos')}
              rows={3}
              placeholder="Describe el trabajo realizado"
              value={f.correctivos}
              onInput={(event) => setField('correctivos', event.currentTarget.value)}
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
                class={cls('tecnicos')}
                type="text"
                placeholder="Ej: Carlos Pérez"
                autocomplete="off"
                autocapitalize="words"
                value={f.tecnicos}
                onInput={(event) => setField('tecnicos', event.currentTarget.value)}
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
            onClick={openMaterialModal}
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

        <div class="submit-dock">
          <button type="submit" class="btn btn-action btn-block btn-generate" disabled={busy}>
            <span>
              {busy ? 'Guardando…' : editingId.value ? 'Guardar cambios' : 'Guardar reporte'}
            </span>
            <span class="btn-generate-icon" aria-hidden="true">
              <IconChevronRight size={16} />
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
