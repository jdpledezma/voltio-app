export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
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
  if (/[",\r\n;]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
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
