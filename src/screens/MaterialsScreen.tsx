import { useMemo, useState } from 'preact/hooks';
import { PeriodNav, Segmented } from '../components/PeriodControls';
import { IconBox, IconChevronRight, IconDownload } from '../components/Icons';
import {
  aggregateMaterials,
  groupAggregatesByUnit,
  ticketsInRange,
} from '../lib/aggregate';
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
import { openTicketDetail, tickets, toast } from '../state/store';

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
  const range = useMemo(() => getPeriodRange(period, anchor), [period, anchor]);
  const current = isCurrentPeriod(period, anchor, now);
  const allTickets = tickets.value;
  const label = periodLabel(period, anchor, now);

  const periodTickets = useMemo(() => ticketsInRange(allTickets, range), [allTickets, range]);
  const aggregates = useMemo(() => aggregateMaterials(allTickets, range), [allTickets, range]);
  const unitGroups = useMemo(() => groupAggregatesByUnit(aggregates), [aggregates]);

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
        <div>
          <p class="screen-kicker">Consumo por período</p>
          <h1 class="screen-title">Materiales</h1>
        </div>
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
          <strong>{periodTickets.length}</strong> ticket{periodTickets.length === 1 ? '' : 's'}
        </span>
        <span>
          <strong>{aggregates.length}</strong> material{aggregates.length === 1 ? '' : 'es'}
        </span>
      </div>

      {unitGroups.length > 0 ? (
        <div class="agg-groups">
          {unitGroups.map((group) => (
            <section
              key={group.unit}
              class="agg-group"
              aria-labelledby={`agg-group-${group.unit}`}
            >
              <h2 class="agg-group-head" id={`agg-group-${group.unit}`}>
                <span class="agg-group-title">{group.label}</span>
                <span class="agg-group-meta">
                  {group.items.length} material{group.items.length === 1 ? '' : 'es'} ·{' '}
                  {group.ticketCount} ticket{group.ticketCount === 1 ? '' : 's'}
                </span>
              </h2>
              <div class="group-list agg-list">
                {group.items.map((agg) => {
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
                              onClick={() => openTicketDetail(item.ticketId)}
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
            </section>
          ))}
        </div>
      ) : (
        <div class="empty-state">
          <span class="empty-icon" aria-hidden="true">
            <IconBox size={26} />
          </span>
          <strong>Sin materiales en este período</strong>
          <p>Los materiales registrados en cada ticket se suman aquí, separados por unidad.</p>
        </div>
      )}
    </div>
  );
}
