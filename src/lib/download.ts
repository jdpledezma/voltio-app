export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.hidden = true;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function downloadText(
  filename: string,
  text: string,
  mime = 'text/plain;charset=utf-8',
): void {
  downloadBlob(filename, new Blob([text], { type: mime }));
}

function csvCell(value: string): string {
  // Evita inyección de fórmulas al abrir el CSV en Excel/Sheets.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\r\n;]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
  return safe;
}

/** Genera un CSV con BOM (Excel lo abre bien) y separador coma. */
export function toCSV(rows: string[][]): string {
  return (
    '\uFEFF' +
    rows
      .map((row) => row.map((c) => csvCell(String(c ?? ''))).join(','))
      .join('\r\n')
  );
}
