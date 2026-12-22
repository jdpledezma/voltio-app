import { useEffect, useState } from 'preact/hooks';
import { fullDateLabel, timeLabel } from '../lib/dates';
import { buildReport } from '../lib/report';
import { fmtQty } from '../lib/text';
import { copyTicketReport, deleteTicket, detailTicket, detailTicketId, startEdit } from '../state/store';
import { IconBack, IconChevronRight, IconCopy, IconEdit, IconTrash } from './Icons';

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

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (confirming) setConfirming(false);
      else detailTicketId.value = null;
    };
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [confirming]);

  if (!record) return null;

  const work = record;
  const edited = work.updatedAt && work.updatedAt !== work.createdAt;

  return (
    <div class="overlay" role="dialog" aria-modal="true" aria-labelledby="detail-title">
      <header class="overlay-head">
        <div class="overlay-bar">
          <button
            type="button"
            class="icon-btn"
            aria-label="Volver"
            onClick={() => {
              detailTicketId.value = null;
            }}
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
            class="btn btn-primary btn-block"
            onClick={() => {
              void copyTicketReport(work);
            }}
          >
            <IconCopy size={18} />
            Copiar reporte
          </button>
          <div class="detail-actions-row">
            <button type="button" class="btn btn-outline" onClick={() => startEdit(work)}>
              <IconEdit size={18} />
              Editar
            </button>
            <button
              type="button"
              class="btn btn-danger-outline"
              onClick={() => setConfirming(true)}
            >
              <IconTrash size={18} />
              Eliminar
            </button>
          </div>
        </div>

        {confirming && (
          <div class="confirm-box" role="alertdialog" aria-label="Confirmar eliminación">
            <p>¿Eliminar este ticket del historial? Esta acción no se puede deshacer.</p>
            <div class="confirm-actions">
              <button
                type="button"
                class="btn btn-outline btn-sm"
                onClick={() => setConfirming(false)}
              >
                Cancelar
              </button>
              <button
                type="button"
                class="btn btn-danger btn-sm"
                onClick={() => {
                  void deleteTicket(work.id);
                }}
              >
                Eliminar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
