import { describe, expect, it } from 'vitest';
import {
  BACKUP_APP,
  BACKUP_VERSION,
  buildBackup,
  parseBackup,
  sanitizeSettings,
  sanitizeTicket,
  ticketsFingerprint,
} from './backup';
import { DEFAULT_CATALOG, DEFAULT_SETTINGS } from './defaults';
import { emptyFields, type Settings, type TicketRecord } from './types';

function makeTicket(overrides: Partial<TicketRecord> = {}): TicketRecord {
  return {
    ...emptyFields(),
    ticket: 'GT12345',
    cliente: 'Juan Pérez',
    id: 't-1',
    createdAt: '2026-01-10T10:00:00.000Z',
    updatedAt: '2026-01-10T10:00:00.000Z',
    materials: [{ code: 'A', name: 'Conector', unit: 'u', qty: 2 }],
    ...overrides,
  };
}

const settings: Settings = {
  welcomed: true,
  technician: 'Carlos',
  technician2: '',
  faultTypes: ['SIN INTERNET', 'LENTITUD'],
  catalog: [{ code: 'A', name: 'Conector', unit: 'u' }],
};

describe('backup', () => {
  it('exporta e importa un respaldo íntegro', () => {
    const text = buildBackup(settings, [makeTicket()]);
    const raw = JSON.parse(text);
    expect(raw.app).toBe(BACKUP_APP);
    expect(raw.version).toBe(BACKUP_VERSION);

    const parsed = parseBackup(text);
    expect(parsed).not.toBeNull();
    expect(parsed?.settings).toEqual(settings);
    expect(parsed?.tickets).toHaveLength(1);
    expect(parsed?.tickets[0].ticket).toBe('GT12345');
    expect(parsed?.tickets[0].materials).toEqual([
      { code: 'A', name: 'Conector', unit: 'u', qty: 2 },
    ]);
  });

  it('rechaza archivos inválidos, de otra app o de versión futura', () => {
    expect(parseBackup('')).toBeNull();
    expect(parseBackup('{no es json')).toBeNull();
    expect(parseBackup(JSON.stringify({ app: 'otra', tickets: [] }))).toBeNull();
    expect(
      parseBackup(JSON.stringify({ app: BACKUP_APP, version: BACKUP_VERSION + 1, tickets: [] })),
    ).toBeNull();
    expect(parseBackup(JSON.stringify({ app: BACKUP_APP, version: 0, tickets: [] }))).toBeNull();
  });

  it('sanea tickets, duplicados, fechas y límites de campos', () => {
    const ticket = sanitizeTicket({
      ...makeTicket(),
      id: '  t-1 ',
      observacion: 'x'.repeat(6000),
      updatedAt: 'fecha-invalida',
      materials: [
        { code: 'A', name: 'Conector', unit: 'm', qty: 2.5 },
        { code: '', name: 'Malo', unit: 'u', qty: 1 },
        { code: 'B', name: 'Cero', unit: 'u', qty: 0 },
        { code: 'C', name: 'Exceso', unit: 'u', qty: 999999 },
      ],
    });
    expect(ticket?.id).toBe('t-1');
    expect(ticket?.observacion).toHaveLength(5000);
    expect(ticket?.updatedAt).toBe(ticket?.createdAt);
    expect(ticket?.materials).toEqual([
      { code: 'A', name: 'Conector', unit: 'm', qty: 2.5 },
      { code: 'C', name: 'Exceso', unit: 'u', qty: 99999 },
    ]);
    expect(sanitizeTicket({ ...makeTicket(), createdAt: 'nope' })).toBeNull();

    const parsed = parseBackup(
      JSON.stringify({
        app: BACKUP_APP,
        version: 1,
        settings,
        tickets: [makeTicket(), makeTicket({ ticket: 'DUPLICADO' }), makeTicket({ id: 't-2' })],
      }),
    );
    expect(parsed?.tickets.map((item) => item.id)).toEqual(['t-1', 't-2']);
  });

  it('normaliza ajustes y usa valores por defecto cuando faltan', () => {
    const fallback = sanitizeSettings(null, true);
    expect(fallback.welcomed).toBe(true);
    expect(fallback.faultTypes.length).toBeGreaterThan(0);
    expect(fallback.catalog).toHaveLength(DEFAULT_CATALOG.length);

    const clean = sanitizeSettings(
      {
        welcomed: 'sí',
        technician: '  Ana  ',
        technician2: '  Luis  ',
        faultTypes: ['SIN INTERNET', 'sin internet', '  ', 'LENTITUD'],
        catalog: [
          { code: 'a', name: 'Uno', unit: 'u' },
          { code: 'A', name: 'Duplicado', unit: 'm' },
          { code: 'B', name: '', unit: 'u' },
        ],
      },
      false,
    );
    expect(clean.welcomed).toBe(false);
    expect(clean.technician).toBe('Ana');
    expect(clean.technician2).toBe('Luis');
    expect(clean.faultTypes).toEqual(['SIN INTERNET', 'LENTITUD']);
    expect(clean.catalog).toEqual([{ code: 'a', name: 'Uno', unit: 'u' }]);

    const defaults = sanitizeSettings({ ...DEFAULT_SETTINGS, faultTypes: [], catalog: [] }, true);
    expect(defaults.faultTypes.length).toBeGreaterThan(0);
    expect(defaults.catalog.length).toBe(DEFAULT_CATALOG.length);
  });

  it('detecta cambios en los tickets con la huella de respaldo', () => {
    const t1 = makeTicket();
    const t2 = makeTicket({ id: 't-2', updatedAt: '2026-01-11T10:00:00.000Z' });
    expect(ticketsFingerprint([t1])).not.toBe(ticketsFingerprint([t1, t2]));
    expect(ticketsFingerprint([t1])).not.toBe(
      ticketsFingerprint([makeTicket({ updatedAt: '2026-01-12T10:00:00.000Z' })]),
    );
    expect(ticketsFingerprint([t1])).toBe(ticketsFingerprint([makeTicket()]));
  });
});
