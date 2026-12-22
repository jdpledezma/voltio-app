import { useState } from 'preact/hooks';
import { PeriodNav, Segmented } from '../components/PeriodControls';
import { IconBox, IconChevronRight, IconDownload } from '../components/Icons';
import { aggregateMaterials, ticketsInRange } from '../lib/aggregate';
import {
  getPeriodRange,
  isCurrentPeriod,
  periodFileTag,
  periodLabel,
  shiftPeriod,
  shortDateLabel,
  timeLabel,
  type Period,
} from '../lib/dates';
import { downloadText, toCSV } from '../lib/download';
import { fmtQty } from '../lib/text';
import { detailTicketId, tickets, toast } from '../state/store';

const PERIOD_OPTIONS: { value: Period; label: string }[] = [
  { value: 'day', label: 'Día' },
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mes' },
];

export function MaterialsScreen() {
  const [period, setPeriod] = useState<Period>('day');
  const [anchor, setAnchor] = useState<Date>(() => new Date());
  const [openCode, setOpenCode] = useState<string | null>(null);

  const now = new Date();
  const range = getPeriodRange(period, anchor);
  const current = isCurrentPeriod(period, anchor, now);
  const allTickets = tickets.value;
  const periodTickets = ticketsInRange(allTickets, range);
  const aggregates = aggregateMaterials(allTickets, range);
  const label = periodLabel(period, anchor, now);

  function changePeriod(next: Period) {
    setPeriod(next);
    setAnchor(new Date());
    setOpenCode(null);
  }

  function shift(delta: number) {
    setAnchor((prev) => shiftPeriod(period, prev, delta));
    setOpenCode(null);
  }

  function handleExport() {
    const rows: string[][] = [['CODIGO', 'MATERIAL', 'UNIDAD', 'CANTIDAD', 'TICKETS']];
    for (const agg of aggregates) {
      rows.push([
        agg.code,
        agg.name,
        agg.unit,
        fmtQty(agg.qty),
        agg.items
          .map((item) => `${item.ticket || 'Sin ticket'} (${item.qty})`)
          .join(' | '),
      ]);
    }
    const fileAnchor = period === 'week' ? range.start : anchor;
    const filename = `voltio-materiales-${periodFileTag(period, fileAnchor)}.csv`;
    downloadText(filename, toCSV(rows), 'text/csv;charset=utf-8');
    toast('CSV exportado.', 'success');
  }

  return (
    <div class="screen">
      <div class="screen-head">
        <h1 class="screen-title">Materiales</h1>
        {aggregates.length > 0 && (
          <button type="button" class="btn btn-outline btn-sm" onClick={handleExport}>
            <IconDownload size={16} />
            CSV
          </button>
        )}
      </div>

      <Segmented
        options={PERIOD_OPTIONS}
        value={period}
        onChange={changePeriod}
        label="Período de materiales"
      />
      <PeriodNav
        label={label}
        onPrev={() => shift(-1)}
        onNext={() => shift(1)}
        canNext={!current}
      />

      <div class="summary-bar">
        <span>
          <strong>{periodTickets.length}</strong> ticket{periodTickets.length === 1 ? '' : 's'} ·{' '}
          <strong>{aggregates.length}</strong> material{aggregates.length === 1 ? '' : 'es'}
        </span>
      </div>

      {aggregates.length > 0 ? (
        <div class="group-list agg-list">
          {aggregates.map((agg) => {
            const open = openCode === agg.code;
            const ticketCount = agg.items.length;
            return (
              <div key={agg.code} class={`agg-row ${open ? 'is-open' : ''}`}>
                <button
                  type="button"
                  class="agg-head"
                  aria-expanded={open}
                  onClick={() => setOpenCode(open ? null : agg.code)}
                >
                  <span class="agg-info">
                    <span class="agg-name">{agg.name}</span>
                    <span class="agg-code">
                      {agg.code} · {ticketCount} ticket{ticketCount === 1 ? '' : 's'}
                    </span>
                  </span>
                  <span class="agg-qty">
                    {fmtQty(agg.qty)}
                    <small>{agg.unit}</small>
                  </span>
                  <IconChevronRight size={18} class="agg-chevron" />
                </button>
                {open && (
                  <div class="agg-body">
                    {agg.items.map((item, index) => (
                      <button
                        type="button"
                        key={`${item.ticketId}-${index}`}
                        class="agg-ticket"
                        onClick={() => {
                          detailTicketId.value = item.ticketId;
                        }}
                      >
                        <span class="agg-ticket-main">
                          <span class="agg-ticket-id">
                            {item.ticket || 'Ticket sin número'}
                          </span>
                          <span class="agg-ticket-meta">
                            {item.cliente || 'Sin cliente'} ·{' '}
                            {shortDateLabel(item.createdAt, now)} {timeLabel(item.createdAt)}
                          </span>
                        </span>
                        <span class="agg-ticket-qty">
                          {fmtQty(item.qty)} {agg.unit}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div class="empty-state">
          <IconBox size={28} />
          <strong>Sin materiales en este período</strong>
          <p>Los materiales registrados en cada ticket se suman aquí.</p>
        </div>
      )}
    </div>
  );
}
