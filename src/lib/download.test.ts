import { describe, expect, it } from 'vitest';
import { toCSV } from './download';

describe('toCSV', () => {
  it('incluye BOM y separa filas con CRLF', () => {
    const csv = toCSV([
      ['A', 'B'],
      ['1', '2'],
    ]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toBe('\uFEFFA,B\r\n1,2');
  });

  it('escapa comillas, comas, punto y coma y saltos de línea', () => {
    const csv = toCSV([['a,b', 'c"d', 'e;f', 'g\nh']]);
    expect(csv).toBe('\uFEFF"a,b","c""d","e;f","g\nh"');
  });

  it('neutraliza inyección de fórmulas en Excel y Sheets', () => {
    const csv = toCSV([['=SUM(A1:A2)', '+1', '-2', '@cmd', '\t=1', 'texto']]);
    expect(csv).toContain("'=SUM(A1:A2)");
    expect(csv).toContain("'+1");
    expect(csv).toContain("'-2");
    expect(csv).toContain("'@cmd");
    expect(csv).toContain("'\t=1");
    expect(csv.endsWith(',texto')).toBe(true);
  });
});
