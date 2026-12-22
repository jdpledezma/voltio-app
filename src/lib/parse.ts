import { FIELD_KEYS, emptyFields, type TicketFields } from './types';
import { cleanLine, normalizeText } from './text';

/** Quita marcas de formato de WhatsApp (*negrita*, ~tachado~) sin tocar guiones bajos de códigos. */
function stripFormattingMarkers(value: string): string {
  return value.replace(/[*~]/g, '');
}

function parseIptv(value: string): 'si' | 'no' | '' {
  const t = normalizeText(value);
  if (!t) return '';
  if (/^(si|yes|activo|activa|true|1)\b/.test(t)) return 'si';
  if (/^(no|inactivo|inactiva|false|0)\b/.test(t)) return 'no';
  return '';
}

/** Reglas de línea "Etiqueta: valor" (toleran emojis y texto extra tras la etiqueta). */
const LABELED: [RegExp, string][] = [
  [/Nro\.?\s*(?:de\s*)?Ticket[^:]*:\s*(GT\s*\d+\S*)/i, 'ticket'],
  [/Nro\.?\s*(?:de\s*)?Ticket[^:]*:\s*(.+)/i, 'ticket'],
  [/^(?:Ticket|TKT)[^:]*:\s*(.+)/i, 'ticket'],
  [/Nombre\s*(?:del\s*)?Cliente[^:]*:\s*(.+)/i, 'cliente'],
  [/Contrato[^:]*:\s*(.+)/i, 'contrato'],
  [/^(?:Nap|NAP)[^:]*:\s*(.+)/i, 'nap'],
  [/^(?:Puerto|Port)[^:]*:\s*(.+)/i, 'puerto'],
  [/(?:Marquilla|Serial\s*Drop)[^:]*:\s*(.+)/i, 'marquilla'],
  [/Marca\s*(?:de\s*)?Onu[^:]*:\s*(.+)/i, 'marcaOnu'],
  [/Modelo\s*(?:de\s*)?Onu[^:]*:\s*(.+)/i, 'modeloOnu'],
  [/Marca\s*(?:de[l]?\s*)?Router[^:]*:\s*(.+)/i, 'marcaRouter'],
  [/Modelo\s*(?:de[l]?\s*)?Router[^:]*:\s*(.+)/i, 'modeloRouter'],
  [/Observaci[oó]n[^:]*:\s*(.+)/i, 'observacion'],
  [/^(?:Tipo\s*de\s*falla|Falla|Problema)[^:]*:\s*(.+)/i, 'tipoFalla'],
  [/Correctivos\s*(?:aplicados)?[^:]*:\s*(.+)/i, 'correctivos'],
  [/(?:Retorno|Potencias?(?:\s*RX)?)[^:]*:\s*(.+)/i, 'retorno'],
  [/IPTV[^:]*:\s*(.+)/i, 'iptv'],
  [/T[eé]cnicos[^:]*:\s*(.*)/i, 'tecnicos'],
  [/Coordenadas?[^:]*:\s*(.+)/i, 'coordenadas'],
];

/** Reglas más flexibles para formatos abreviados ("Cliente: ...", "F: ..."). */
const LOOSE: [RegExp, string][] = [
  [/^(?:Cliente|C)\s*[:=]\s*(.+)/i, 'cliente'],
  [/^(?:Tipo\s*de\s*falla|Falla|F|Problema)\s*[:=]\s*(.+)/i, 'tipoFalla'],
  [/^(?:Observaciones|Obs|Notas|Comentarios)\s*[:=]\s*(.+)/i, 'observacion'],
  [/^(?:Coordenadas|Ubicaci[oó]n|GPS)\s*[:=]\s*(.+)/i, 'coordenadas'],
  [/^(?:Retorno|Potencia(?:\s*RX)?|Rx)\s*[:=]\s*(.+)/i, 'retorno'],
];

interface ParseAccumulator extends Partial<Record<keyof TicketFields, string>> {
  [key: string]: string | undefined;
}

/**
 * Extrae los campos del ticket desde el texto pegado (mensaje de WhatsApp,
 * logs del sistema o el reporte generado por Voltio).
 */
export function parseTicketText(input: string): Partial<TicketFields> {
  if (!input || typeof input !== 'string') return {};

  const source = stripFormattingMarkers(input);
  const lines = source.split(/\r?\n/).map(cleanLine);
  const nonEmpty = lines.filter(Boolean);
  const out: ParseAccumulator = {};

  // 1) Etiquetas explícitas
  for (const line of nonEmpty) {
    for (const [re, key] of LABELED) {
      if (out[key]) continue;
      const m = line.match(re);
      if (m && m[1]) {
        const v = m[1].trim();
        if (v) out[key] = v;
      }
    }
  }

  // 2) Formatos abreviados
  for (const line of nonEmpty) {
    for (const [re, key] of LOOSE) {
      if (out[key]) continue;
      const m = line.match(re);
      if (m && m[1]) {
        const v = m[1].trim();
        if (v) out[key] = v;
      }
    }
  }

  // 3) Formato tipo tabla: encabezado "Tipo" y el valor en la línea siguiente
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i]) continue;
    if (!out.tipoFalla && /^Tipo$/i.test(lines[i])) {
      for (let j = i + 1; j < lines.length; j++) {
        if (lines[j]) {
          out.tipoFalla = lines[j];
          break;
        }
      }
    }
  }

  // 4) "Cliente" como encabezado seguido del nombre en la línea siguiente
  if (!out.cliente) {
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      const isClientHeader =
        /^(?:Nombre\s+(?:del\s+)?)?Cliente\s*$/i.test(l) ||
        (/^Cliente\s+\S/i.test(l) && !/^Cliente\s*[:=]/i.test(l));
      if (isClientHeader) {
        for (let j = i + 1; j < lines.length; j++) {
          if (lines[j]) {
            out.cliente = lines[j];
            break;
          }
        }
        if (out.cliente) break;
      }
    }
  }

  // 5) Ticket sin etiqueta: "GT12345" al inicio de línea (nombre del cliente en la siguiente)
  if (!out.ticket) {
    const idx = nonEmpty.findIndex((l) => /^GT\s*\d+/i.test(l));
    if (idx >= 0) {
      out.ticket = nonEmpty[idx].match(/^GT\s*\d+\S*/i)?.[0] ?? '';
      if (!out.cliente && idx + 1 < nonEmpty.length) {
        const next = nonEmpty[idx + 1];
        if (next && !/[:=]/.test(next) && !/^(GT|CO)/i.test(next)) out.cliente = next;
      }
    } else {
      const m = source.match(/\b(GT\s*\d{3,})\b/i);
      if (m) out.ticket = m[1];
    }
  }

  // 6) Contrato en cualquier parte del texto
  if (!out.contrato || !/CO/i.test(out.contrato)) {
    const m = source.match(/\b(CO[-\s]?\d{2,})\b/i);
    if (m) out.contrato = m[1];
  }

  // 7) NAP / puerto
  if (!out.nap) {
    const m = source.match(/\bTSFA_NAP_\S+/i);
    if (m) out.nap = m[0];
  }
  if (!out.nap) {
    const m = source.match(/\bNAP\s*[:#]?\s*(\d+)\b/i);
    if (m) out.nap = m[1];
  }
  if (!out.puerto) {
    for (const re of [
      /\bPUERTO\s*[:#]?\s*(\d+)/i,
      /\(Port\s*(\d+)\)/i,
      /\bPort\s*\(?\s*(\d+)/i,
    ]) {
      const m = source.match(re);
      if (m) {
        out.puerto = m[1];
        break;
      }
    }
  }

  // 8) Marquilla / serial drop sin etiqueta completa
  if (!out.marquilla) {
    const m =
      source.match(/\b(?:Marquilla|Serial\s*Drop)[^:\n]*:\s*(\S+)/i) ??
      source.match(/\b(?:Marquilla|MARQUILLA|marquilla)\s*[:=]?\s*(\S+)/i);
    if (m) out.marquilla = m[1];
  }

  // 9) Retorno / potencia RX
  if (!out.retorno) {
    const m =
      source.match(
        /ONU\/OLT Rx signal[^]*?([-\d]+\.[\d]+\s*dBm\s*\/\s*[-\d]+\.[\d]+\s*dBm)/i,
      ) ??
      source.match(/Rx\s*(?:signal|power|potencia)?[^:\n]*:\s*([^\n]+)/i) ??
      source.match(/([-\d]+\.[\d]+\s*dBm(?:\s*\/\s*[-\d]+\.[\d]+\s*dBm)?)/i);
    if (m) out.retorno = m[1].trim();
  }

  // 10) Coordenadas (texto o enlaces de mapas)
  if (!out.coordenadas) {
    const m =
      source.match(/(-?\d{1,3}\.\d{4,})\s*[,;]\s*(-?\d{1,3}\.\d{4,})/) ??
      source.match(/[?&](?:q|query|ll|center)=(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/i) ??
      source.match(/@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/);
    if (m) out.coordenadas = `${m[1]},${m[2]}`;
  }

  // 11) Técnicos en varias líneas
  if (!out.tecnicos) {
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/^T[eé]cnicos\s*[:=]\s*(.*)$/i);
      if (!m) continue;
      const inline = m[1].trim();
      if (inline) {
        out.tecnicos = inline;
        break;
      }
      const names: string[] = [];
      for (let j = i + 1; j < lines.length; j++) {
        const n = lines[j];
        if (!n) break;
        if (/^[-=]{3,}/.test(n)) break;
        if (/^[^:]{2,40}:\s*/.test(n)) break; // siguiente etiqueta
        names.push(n);
      }
      if (names.length) out.tecnicos = names.join(', ');
      break;
    }
  }

  // ---- Normalización final ----
  if (out.ticket) {
    const gt = out.ticket.match(/GT\s*\d+\S*/i);
    out.ticket = (gt ? gt[0].replace(/\s+/g, '') : out.ticket.replace(/[,.;]+$/, '')).trim();
    out.ticket = out.ticket.toUpperCase();
  }
  if (out.contrato) {
    const co = out.contrato.match(/CO[-\s]?\d+/i);
    if (co) out.contrato = co[0].replace(/\s+/g, '').toUpperCase();
    else out.contrato = out.contrato.replace(/[,.;]+$/, '').trim();
  }
  if (out.nap) {
    const tsfa = out.nap.match(/TSFA_NAP_\S+/i);
    out.nap = (tsfa ? tsfa[0] : out.nap).replace(/[,.;]+$/, '').trim();
  }
  if (out.puerto) {
    const num = out.puerto.match(/^\s*(\d+)/);
    if (num) out.puerto = num[1];
  }
  if (out.marquilla) out.marquilla = out.marquilla.replace(/[,.;]+$/, '').trim();

  const result: Partial<TicketFields> = {};
  for (const key of FIELD_KEYS) {
    const value = (out[key] ?? '').trim();
    if (!value) continue;
    if (key === 'iptv') {
      const normalized = parseIptv(value);
      if (normalized) result.iptv = normalized;
      continue;
    }
    Object.assign(result, { [key]: value });
  }
  return result;
}

/** Campos vacíos iniciales + parseo, útil para migraciones. */
export function parsedToFields(parsed: Partial<TicketFields>): TicketFields {
  return { ...emptyFields(), ...parsed };
}
