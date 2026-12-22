import { describe, expect, it } from 'vitest';
import {
  dayGroupLabel,
  getPeriodRange,
  isCurrentPeriod,
  localDateKey,
  periodFileTag,
  periodLabel,
  shiftPeriod,
} from './dates';

describe('dates', () => {
  const tuesday = new Date(2026, 11, 22, 15, 30, 0);

  it('la semana empieza en lunes y usa rangos [inicio, fin)', () => {
    const range = getPeriodRange('week', tuesday);
    expect(range.start.getFullYear()).toBe(2026);
    expect(range.start.getMonth()).toBe(11);
    expect(range.start.getDate()).toBe(21);
    expect(range.end.getDate()).toBe(28);
    expect(range.start.getHours()).toBe(0);
  });

  it('calcula día y mes locales', () => {
    const day = getPeriodRange('day', tuesday);
    expect(localDateKey(day.start.toISOString())).toBe('2026-12-22');
    expect(day.end.getDate()).toBe(23);

    const month = getPeriodRange('month', tuesday);
    expect(month.start.getMonth()).toBe(11);
    expect(month.start.getDate()).toBe(1);
    expect(month.end.getMonth()).toBe(0);
    expect(month.end.getFullYear()).toBe(2027);
  });

  it('desplaza períodos correctamente', () => {
    expect(localDateKey(shiftPeriod('day', tuesday, 1))).toBe('2026-12-23');
    expect(localDateKey(shiftPeriod('week', tuesday, -1))).toBe('2026-12-15');
    const prevMonth = shiftPeriod('month', tuesday, -1);
    expect(prevMonth.getMonth()).toBe(10);
    expect(prevMonth.getDate()).toBe(1);
  });

  it('reconoce el período actual y etiquetas relativas', () => {
    expect(isCurrentPeriod('week', tuesday, new Date(2026, 11, 24))).toBe(true);
    expect(isCurrentPeriod('month', new Date(2026, 10, 10), tuesday)).toBe(false);
    expect(periodLabel('day', tuesday, tuesday)).toBe('Hoy');
    expect(periodLabel('day', new Date(2026, 11, 21), tuesday)).toBe('Ayer');
    expect(periodLabel('week', tuesday, tuesday)).toBe('Esta semana');
    expect(periodLabel('month', tuesday, tuesday)).toBe('Este mes');
    expect(periodFileTag('month', tuesday)).toBe('2026-12');
    expect(periodFileTag('day', tuesday)).toBe('2026-12-22');
    expect(periodFileTag('all', tuesday)).toBe('todo');
  });

  it('agrupa por día con Hoy / Ayer', () => {
    expect(dayGroupLabel(tuesday.toISOString(), new Date(2026, 11, 22, 20))).toBe('Hoy');
    expect(dayGroupLabel(tuesday.toISOString(), new Date(2026, 11, 23, 8))).toBe('Ayer');
  });
});
