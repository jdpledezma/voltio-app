/** Minúsculas y sin acentos, para búsquedas y comparaciones. */
export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function capitalize(value: string): string {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/** Formatea cantidades: enteros sin decimales, decimales con hasta 2 cifras. */
export function fmtQty(value: number): string {
  if (!Number.isFinite(value)) return '0';
  if (Number.isInteger(value)) return String(value);
  return String(Math.round(value * 100) / 100);
}

/** Limpia caracteres invisibles (LRM, zero-width, etc.) que llegan en textos copiados. */
export function cleanLine(line: string): string {
  return line.replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g, '').trim();
}
