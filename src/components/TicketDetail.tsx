import { useEffect, useRef, useState } from 'preact/hooks';
import { useDialogFocus, useScrollLock } from '../lib/dialog';
import { fullDateLabel, timeLabel } from '../lib/dates';
import { buildReport } from '../lib/report';
import { fmtQty } from '../lib/text';
import {
  copyTicketReport,
  deleteTicket,
  detailTicket,
  dismissOverlay,
  shareTicketReport,
  startEdit,
} from '../state/store';
import { IconBack, IconChevronRight, IconCopy, IconEdit, IconShare, IconTrash } from './Icons';

function InfoSection({ title, rows }: { title: string; rows: [string, string][] }) {
  const filled = rows.filter(([, value]) => value && value.trim());
  if (!filled.length) return null;
  return (
    <section class="detail-section">
      <h2 class="section-title">{title}</h2>
      <dl class="group-list">
        {filled.map(([label, value]) => (
          <div class="detail-row" key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function TicketDetail() {
  const record = detailTicket.value;
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const deleteLinkRef = useRef<HTMLButtonElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  useScrollLock();
  useDialogFocus(overlayRef, {
    onEscape: () => {
      if (confirming) setConfirming(false);
      else dismissOverlay('detail');
    },
  });

  useEffect(() => {
    if (confirming) cancelRef.current?.focus();
  }, [confirming]);

  if (!record) return null;
  const work = record;
  const edited = work.updatedAt && work.updatedAt !== work.createdAt;

  async function onDelete() {
    if (deleting) return;
    setDeleting(true);
    await deleteTicket(work.id);
    setDeleting(false);
  }

  return (
    <div
      class="overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-title"
      ref={overlayRef}
    >
      <header class="overlay-head">
        <div class="overlay-bar">
          <button
            type="button"
            class="icon-btn"
            aria-label="Volver"
            onClick={() => dismissOverlay('detail')}
          >
            <IconBack />
          </button>
          <h1 class="overlay-title" id="detail-title">
            {work.ticket || 'Ticket sin número'}
          </h1>
        </div>
      </header>

      <div class="overlay-body">
        <p class="detail-date">
          {fullDateLabel(work.createdAt)} · {timeLabel(work.createdAt)}
          {edited ? ' · Editado' : ''}
        </p>

        <InfoSection
          title="Cliente"
          rows={[
            ['Nombre', work.cliente],
            ['Contrato', work.contrato],
            ['Coordenadas', work.coordenadas],
          ]}
        />
        <InfoSection
          title="Red"
          rows={[
            ['NAP', work.nap],
            ['Puerto', work.puerto],
            ['Marquilla / Serial Drop', work.marquilla],
          ]}
        />
        <InfoSection
          title="Equipo"
          rows={[
            ['Marca ONU', work.marcaOnu],
            ['Modelo ONU', work.modeloOnu],
            ['Marca Router', work.marcaRouter],
            ['Modelo Router', work.modeloRouter],
          ]}
        />
        <InfoSection
          title="Falla"
          rows={[
            ['Tipo de falla', work.tipoFalla],
            ['Observación', work.observacion],
          ]}
        />
        <InfoSection
          title="Trabajo realizado"
          rows={[
            ['Retorno', work.retorno],
            ['Correctivos aplicados', work.correctivos],
            ['IPTV', work.iptv === 'si' ? 'Sí' : work.iptv === 'no' ? 'No' : ''],
            ['Técnicos', work.tecnicos],
          ]}
        />

        {work.materials.length > 0 && (
          <section class="detail-section">
            <h2 class="section-title">Materiales usados</h2>
            <ul class="group-list detail-mats">
              {work.materials.map((m) => (
                <li key={m.code}>
                  <span>{m.name}</span>
                  <span class="qty">
                    {fmtQty(m.qty)} {m.unit}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <details class="disclosure report-details">
          <summary class="disclosure-summary">
            <span>Ver reporte para WhatsApp</span>
            <IconChevronRight size={18} class="disclosure-chevron" />
          </summary>
          <pre class="report-text">{buildReport(work, work.materials)}</pre>
        </details>

        <div class="detail-actions">
          <button
            type="button"
            class="btn btn-action btn-block btn-lg"
            onClick={() => {
              void shareTicketReport(work);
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
                void copyTicketReport(work);
              }}
            >
              <IconCopy size={18} />
              Copiar
            </button>
            <button type="button" class="btn btn-outline" onClick={() => startEdit(work)}>
              <IconEdit size={18} />
              Editar
            </button>
          </div>
        </div>

        {!confirming ? (
          <button
            type="button"
            class="link-danger"
            ref={deleteLinkRef}
            onClick={() => setConfirming(true)}
          >
            <IconTrash size={16} />
            Eliminar ticket
          </button>
        ) : (
          <div class="confirm-box" role="alertdialog" aria-label="Confirmar eliminación">
            <p>¿Eliminar este ticket del historial? Podrás deshacerlo unos segundos desde el aviso.</p>
            <div class="confirm-actions">
              <button
                type="button"
                class="btn btn-outline btn-sm"
                ref={cancelRef}
                onClick={() => {
                  setConfirming(false);
                  window.setTimeout(() => deleteLinkRef.current?.focus(), 0);
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                class="btn btn-danger btn-sm"
                disabled={deleting}
                onClick={() => {
                  void onDelete();
                }}
              >
                {deleting ? 'Eliminando…' : 'Eliminar'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
