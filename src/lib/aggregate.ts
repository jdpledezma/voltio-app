import type { MaterialUnit, TicketRecord } from './types';

export interface MaterialTicketItem {
  ticketId: string;
  ticket: string;
  cliente: string;
  createdAt: string;
  qty: number;
}

export interface MaterialAggregate {
  code: string;
  name: string;
  unit: MaterialUnit;
  qty: number;
  items: MaterialTicketItem[];
}

export interface DateRange {
  start: Date;
  end: Date;
}

export function isInRange(iso: string, range?: DateRange): boolean {
  if (!range) return true;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return false;
  return d >= range.start && d < range.end;
}

export function ticketsInRange(records: TicketRecord[], range?: DateRange): TicketRecord[] {
  if (!range) return records;
  return records.filter((r) => isInRange(r.createdAt, range));
}

/**
 * Suma los materiales consumidos en los tickets del rango indicado.
 * Cada total conserva la lista de tickets que lo originaron.
 */
export function aggregateMaterials(
  records: TicketRecord[],
  range?: DateRange,
): MaterialAggregate[] {
  const map = new Map<string, MaterialAggregate>();

  for (const record of records) {
    if (!isInRange(record.createdAt, range)) continue;
    for (const m of record.materials ?? []) {
      if (!m || !(m.qty > 0)) continue;
      let agg = map.get(m.code);
      if (!agg) {
        agg = { code: m.code, name: m.name, unit: m.unit, qty: 0, items: [] };
        map.set(m.code, agg);
      }
      agg.qty += m.qty;
      agg.items.push({
        ticketId: record.id,
        ticket: record.ticket,
        cliente: record.cliente,
        createdAt: record.createdAt,
        qty: m.qty,
      });
    }
  }

  const list = [...map.values()];
  for (const agg of list) {
    agg.items.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }
  list.sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name, 'es'));
  return list;
}
