import { describe, expect, it } from 'vitest';
import { buildReport } from './report';
import { emptyFields } from './types';

describe('buildReport', () => {
  it('omite secciones vacías y termina con el separador de Voltio', () => {
    const fields = {
      ...emptyFields(),
      ticket: 'GT1',
      cliente: 'Juan',
    };
    expect(buildReport(fields, [])).toBe(
      'Nro. de Ticket: GT1\nNombre del Cliente: Juan\n----------------',
    );
  });

  it('incluye materiales, técnicos e IPTV solo cuando corresponde', () => {
    const fields = {
      ...emptyFields(),
      ticket: 'GT2',
      cliente: 'Ana',
      iptv: 'si' as const,
      tecnicos: 'Carlos, Luis',
    };
    const report = buildReport(fields, [
      { code: 'A', name: 'Conector', unit: 'u', qty: 2 },
      { code: 'B', name: 'Fibra', unit: 'm', qty: 0 },
    ]);
    expect(report).toContain('IPTV: Sí');
    expect(report).toContain('Materiales:\n- 2 u de Conector');
    expect(report).not.toContain('Fibra');
    expect(report).toContain('Técnicos:\nCarlos\nLuis');
    expect(report.endsWith('\n----------------')).toBe(true);
  });
});
