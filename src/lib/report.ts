import type { TicketFields, TicketMaterials } from './types';

function labelValue(pairs: [string, string][]): string[] {
  return pairs
    .filter(([, v]) => v && v.trim())
    .map(([label, value]) => `${label}: ${value.trim()}`);
}

/**
 * Arma el texto del reporte para WhatsApp (sin emojis).
 * Solo incluye las secciones que tienen datos.
 */
export function buildReport(f: TicketFields, materials: TicketMaterials[]): string {
  const blocks: string[] = [];
  const push = (lines: string[]) => {
    if (lines.length) blocks.push(lines.join('\n'));
  };

  push(
    labelValue([
      ['Nro. de Ticket', f.ticket],
      ['Nombre del Cliente', f.cliente],
      ['Contrato', f.contrato],
      ['Coordenadas', f.coordenadas],
    ]),
  );
  push(
    labelValue([
      ['Nap', f.nap],
      ['Puerto', f.puerto],
      ['Marquilla', f.marquilla],
    ]),
  );
  push(
    labelValue([
      ['Marca de Onu', f.marcaOnu],
      ['Modelo de Onu', f.modeloOnu],
      ['Marca del router', f.marcaRouter],
      ['Modelo del router', f.modeloRouter],
    ]),
  );
  push(
    labelValue([
      ['Falla', f.tipoFalla],
      ['Observación', f.observacion],
    ]),
  );
  push(
    labelValue([
      ['Correctivos aplicados', f.correctivos],
      ['Retorno', f.retorno],
      ['IPTV', f.iptv === 'si' ? 'Sí' : f.iptv === 'no' ? 'No' : ''],
    ]),
  );

  const used = materials.filter((m) => m.qty > 0);
  if (used.length) {
    blocks.push(
      [
        'Materiales:',
        ...used.map((m) => `- ${m.qty} ${m.unit} de ${m.name}`),
      ].join('\n'),
    );
  }

  const technicians = f.tecnicos
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (technicians.length) {
    blocks.push(['Técnicos:', ...technicians].join('\n'));
  }

  return `${blocks.join('\n\n')}\n----------------`;
}
