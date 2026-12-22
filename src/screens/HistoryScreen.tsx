import { useMemo, useState } from 'preact/hooks';
import { PeriodNav, Segmented } from '../components/PeriodControls';
import { IconChevronRight, IconHistory, IconSearch } from '../components/Icons';
import {
  dayGroupLabel,
  getPeriodRange,
  isCurrentPeriod,
  localDateKey,
  periodLabel,
  shiftPeriod,
  timeLabel,
  type HistoryPeriod,
} from '../lib/dates';
import { normalizeText } from '../lib/text';
import type { TicketRecord } from '../lib/types';
import { openTicketDetail, tickets } from '../state/store';

const PERIOD_OPTIONS: { value: HistoryPeriod; label: string }[] = [
  { value: 'day', label: 'Día' },
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mes' },
  { value: 'all', label: 'Todo' },
];

interface DayGroup {
  key: string;
  label: string;
  items: TicketRecord[];
}

export function HistoryScreen() {
  const [period, setPeriod] = useState<HistoryPeriod>('month');
  const [anchor, setAnchor] = useState<Date>(() => new Date());
  const [query, setQuery] = useState('');

  const now = new Date();
  const allTickets = tickets.value;
  const current = period === 'all' ? true : isCurrentPeriod(period, anchor, now);
  const normalizedQuery = normalizeText(query);

  const filtered = useMemo(() => {
    const range = period === 'all' ? undefined : getPeriodRange(period, anchor);
    return allTickets.filter((ticket) => {
      if (range) {
        const d = new Date(ticket.createdAt);
        if (d < range.start || d >= range.end) return false;
      }
      if (!normalizedQuery) return true;
      const haystack = [
        ticket.ticket,
        ticket.cliente,
        ticket.contrato,
        ticket.tipoFalla,
        ticket.tecnicos,
        ticket.observacion,
        ...ticket.materials.map((m) => `${m.name} ${m.code}`),
      ];
      return haystack.some((value) => normalizeText(value || '').includes(normalizedQuery));
    });
    // `anchor` se usa a través de getPeriodRange; `period` define el rango.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allTickets, period, anchor, normalizedQuery]);

  const groups = useMemo(() => {
    const result: DayGroup[] = [];
    const groupMap = new Map<string, DayGroup>();
    for (const ticket of filtered) {
      const key = localDateKey(ticket.createdAt);
      let group = groupMap.get(key);
      if (!group) {
        group = { key, label: dayGroupLabel(ticket.createdAt, now), items: [] };
        groupMap.set(key, group);
        result.push(group);
      }
      group.items.push(ticket);
    }
    return result;
    // `now` solo afecta etiquetas relativas (Hoy/Ayer); se recalcula con los filtros.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered]);

  function changePeriod(next: HistoryPeriod) {
    setPeriod(next);
    setAnchor(new Date());
  }

  const isEmptyLibrary = allTickets.length === 0;

  return (
    <div class="screen">
      <div class="screen-head">
        <div>
          <p class="screen-kicker">Registro de campo</p>
          <h1 class="screen-title">Historial</h1>
        </div>
        <span class="screen-meta">
          {filtered.length} ticket{filtered.length === 1 ? '' : 's'}
        </span>
      </div>

      <Segmented
        options={PERIOD_OPTIONS}
        value={period}
        onChange={changePeriod}
        label="Período del historial"
      />
      {period !== 'all' && (
        <PeriodNav
          label={periodLabel(period, anchor, now)}
          onPrev={() => setAnchor((prev) => shiftPeriod(period, prev, -1))}
          onNext={() => setAnchor((prev) => shiftPeriod(period, prev, 1))}
          canNext={!current}
        />
      )}

      <div class="search-field">
        <IconSearch size={20} />
        <input
          class="search-input"
          type="search"
          placeholder="Ticket, cliente, falla o material..."
          aria-label="Buscar en el historial"
          value={query}
          onInput={(e) => setQuery(e.currentTarget.value)}
        />
      </div>

      {isEmptyLibrary ? (
        <div class="empty-state">
          <span class="empty-icon" aria-hidden="true">
            <IconHistory size={26} />
          </span>
          <strong>Aún no hay tickets</strong>
          <p>Genera tu primer reporte desde Nuevo y aparecerá aquí.</p>
        </div>
      ) : filtered.length === 0 ? (
        <div class="empty-state">
          <span class="empty-icon" aria-hidden="true">
            <IconSearch size={26} />
          </span>
          <strong>{normalizedQuery ? 'Sin resultados' : 'Sin tickets en este período'}</strong>
          <p>
            {normalizedQuery
              ? 'Prueba con otro período o limpia la búsqueda.'
              : 'No hay tickets registrados en este período.'}
          </p>
          <button
            type="button"
            class="btn btn-outline btn-sm"
            onClick={() => {
              setPeriod('all');
              setQuery('');
              setAnchor(new Date());
            }}
          >
            Ver todos
          </button>
        </div>
      ) : (
        groups.map((group) => (
          <section key={group.key} class="hist-group" aria-label={group.label}>
            <h2 class="hist-day">
              <span>{group.label}</span>
              <span class="hist-day-count">
                {group.items.length} ticket{group.items.length === 1 ? '' : 's'}
              </span>
            </h2>
            <div class="group-list">
              {group.items.map((ticket) => (
                <button
                  type="button"
                  key={ticket.id}
                  class="hist-item"
                  onClick={() => openTicketDetail(ticket.id)}
                >
                  <span class="hist-main">
                    <span class="hist-top">
                      <span class="hist-ticket">{ticket.ticket || 'Ticket sin número'}</span>
                      <span class="hist-time">{timeLabel(ticket.createdAt)}</span>
                    </span>
                    <span class="hist-client">
                      {ticket.cliente || 'Sin cliente'}
                      {ticket.contrato ? ` · ${ticket.contrato}` : ''}
                    </span>
                    {ticket.tipoFalla && <span class="hist-fault">{ticket.tipoFalla}</span>}
                  </span>
                  <span class="hist-side">
                    {ticket.materials.length > 0 && (
                      <span class="hist-mats">{ticket.materials.length} mat.</span>
                    )}
                    <IconChevronRight size={18} />
                  </span>
                </button>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
