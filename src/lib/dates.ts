import { capitalize, fmtQty } from './text';

export type Period = 'day' | 'week' | 'month';
export type HistoryPeriod = Period | 'all';

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

export interface DateRange {
  start: Date;
  end: Date;
}

/** Rango [start, end) en hora local. La semana empieza en lunes. */
export function getPeriodRange(period: Period, anchor: Date): DateRange {
  if (period === 'day') {
    const start = startOfDay(anchor);
    return { start, end: addDays(start, 1) };
  }
  if (period === 'week') {
    const d = startOfDay(anchor);
    const dow = (d.getDay() + 6) % 7; // lunes = 0
    const start = addDays(d, -dow);
    return { start, end: addDays(start, 7) };
  }
  const start = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const end = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 1);
  return { start, end };
}

export function shiftPeriod(period: Period, anchor: Date, delta: number): Date {
  if (period === 'day') return addDays(anchor, delta);
  if (period === 'week') return addDays(anchor, delta * 7);
  return new Date(anchor.getFullYear(), anchor.getMonth() + delta, 1);
}

export function isCurrentPeriod(period: Period, anchor: Date, now = new Date()): boolean {
  return getPeriodRange(period, anchor).start.getTime() === getPeriodRange(period, now).start.getTime();
}

const fmtTime = new Intl.DateTimeFormat('es-CO', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});
const fmtDayMonth = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short' });
const fmtDayMonthYear = new Intl.DateTimeFormat('es-CO', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});
const fmtMonthYear = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric' });
const fmtLongDate = new Intl.DateTimeFormat('es-CO', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

function clean(s: string): string {
  return s.replace(/\./g, '').replace(/\s+/g, ' ').trim();
}

function dayMonth(d: Date): string {
  return clean(fmtDayMonth.format(d));
}

export function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function timeLabel(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return fmtTime.format(d);
}

/** "lun, 21 dic" (con año si no es del año actual). */
export function shortDateLabel(iso: string, now = new Date()): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const base = clean(fmtDayMonthYear.format(d));
  return d.getFullYear() === now.getFullYear() ? base : `${base} ${d.getFullYear()}`;
}

/** Encabezado de grupo en el historial: "Hoy", "Ayer" o "lun, 21 dic". */
export function dayGroupLabel(iso: string, now = new Date()): string {
  const d = new Date(iso);
  if (sameDay(d, now)) return 'Hoy';
  if (sameDay(d, addDays(now, -1))) return 'Ayer';
  return capitalize(shortDateLabel(iso, now));
}

export function fullDateLabel(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return capitalize(clean(fmtLongDate.format(d)));
}

export function monthYearLabel(d: Date): string {
  return capitalize(clean(fmtMonthYear.format(d)).replace(' de ', ' de '));
}

/** Etiqueta legible del período seleccionado. */
export function periodLabel(period: Period, anchor: Date, now = new Date()): string {
  if (period === 'day') {
    const d = startOfDay(anchor);
    if (sameDay(d, now)) return 'Hoy';
    if (sameDay(d, addDays(now, -1))) return 'Ayer';
    return capitalize(shortDateLabel(d.toISOString(), now));
  }
  if (period === 'week') {
    if (isCurrentPeriod('week', anchor, now)) return 'Esta semana';
    const { start, end } = getPeriodRange('week', anchor);
    const last = addDays(end, -1);
    return `Semana del ${dayMonth(start)} al ${dayMonth(last)}`;
  }
  if (isCurrentPeriod('month', anchor, now)) return 'Este mes';
  return monthYearLabel(anchor);
}

/** Clave local YYYY-MM-DD para agrupar por día. */
export function localDateKey(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function periodFileTag(period: HistoryPeriod, anchor: Date): string {
  if (period === 'all') return 'todo';
  if (period === 'month') {
    return `${anchor.getFullYear()}-${String(anchor.getMonth() + 1).padStart(2, '0')}`;
  }
  if (period === 'week') return `semana-${localDateKey(anchor)}`;
  return localDateKey(anchor);
}

/** Cantidades con formato: enteros tal cual. Reexport para conveniencia. */
export const formatQty = fmtQty;
