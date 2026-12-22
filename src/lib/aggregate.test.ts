import { describe, expect, it } from 'vitest';
import { aggregateMaterials, groupAggregatesByUnit, ticketsInRange } from './aggregate';
import type { TicketMaterials, TicketRecord } from './types';

function ticket(
  id: string,
  createdAt: string,
  materials: TicketMaterials[],
  ticketNumber = id.toUpperCase(),
): TicketRecord {
  return {
    id,
    ticket: ticketNumber,
    cliente: `Cliente ${id}`,
    contrato: '',
    coordenadas: '',
    nap: '',
    puerto: '',
    marquilla: '',
    marcaOnu: '',
    modeloOnu: '',
    marcaRouter: '',
    modeloRouter: '',
    tipoFalla: '',
    observacion: '',
    retorno: '',
    correctivos: '',
    iptv: '',
    tecnicos: '',
    createdAt,
    updatedAt: createdAt,
    materials,
  };
}

describe('aggregateMaterials', () => {
  const t1 = ticket('t1', '2026-01-10T10:00:00.000Z', [
    { code: 'A', name: 'Conector', unit: 'u', qty: 2 },
    { code: 'B', name: 'Fibra', unit: 'm', qty: 10 },
  ]);
  const t2 = ticket('t2', '2026-01-12T10:00:00.000Z', [
    { code: 'A', name: 'Conector', unit: 'u', qty: 3 },
    { code: 'C', name: 'Roseta', unit: 'u', qty: 5 },
  ]);
  const t3 = ticket('t3', '2026-02-02T10:00:00.000Z', [
    { code: 'A', name: 'Conector', unit: 'u', qty: 100 },
  ]);
  const range = { start: new Date('2026-01-01T00:00:00.000Z'), end: new Date('2026-02-01T00:00:00.000Z') };

  it('suma cantidades solo dentro del rango y conserva los tickets de origen', () => {
    const result = aggregateMaterials([t1, t2, t3], range);
    const a = result.find((item) => item.code === 'A');
    expect(a?.qty).toBe(5);
    expect(a?.items.map((item) => item.ticketId)).toEqual(['t2', 't1']);
    expect(result.find((item) => item.code === 'B')?.qty).toBe(10);
    expect(result.find((item) => item.code === 'C')?.qty).toBe(5);
    expect(ticketsInRange([t1, t2, t3], range).map((item) => item.id)).toEqual(['t1', 't2']);
  });

  it('ignora cantidades no positivas o inválidas', () => {
    const weird = ticket('t4', '2026-01-15T10:00:00.000Z', [
      { code: 'A', name: 'Conector', unit: 'u', qty: 0 },
      { code: 'A', name: 'Conector', unit: 'u', qty: Number.NaN },
      { code: 'B', name: 'Fibra', unit: 'm', qty: 4 },
    ]);
    const result = aggregateMaterials([weird], range);
    expect(result).toHaveLength(1);
    expect(result[0].code).toBe('B');
    expect(result[0].qty).toBe(4);
  });

  it('agrupa por unidad sin mezclar metros con unidades', () => {
    const groups = groupAggregatesByUnit(aggregateMaterials([t1, t2, t3], range));
    expect(groups.map((group) => group.unit)).toEqual(['u', 'm']);
    expect(groups[0].label).toBe('Unidades');
    expect(groups[0].items.map((item) => item.code)).toEqual(['A', 'C']);
    expect(groups[0].ticketCount).toBe(2);
    expect(groups[1].label).toBe('Metros');
    expect(groups[1].items.map((item) => item.code)).toEqual(['B']);
  });
});
