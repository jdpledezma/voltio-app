import { DEFAULT_CATALOG, DEFAULT_FAULT_TYPES } from './defaults';
import { FIELD_KEYS, emptyFields, type Material, type Settings, type TicketMaterials, type TicketRecord } from './types';

export const BACKUP_APP = 'voltio';
export const BACKUP_VERSION = 1;

export interface BackupFile {
  app: 'voltio';
  version: number;
  exportedAt: string;
  settings: Settings;
  tickets: TicketRecord[];
}

function str(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

export function sanitizeMaterials(raw: unknown): TicketMaterials[] {
  if (!Array.isArray(raw)) return [];
  const out: TicketMaterials[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const m = item as Record<string, unknown>;
    const code = str(m.code).trim();
    const name = str(m.name).trim();
    const qty = Number(m.qty);
    if (!code || !name || !Number.isFinite(qty) || qty <= 0) continue;
    out.push({
      code,
      name,
      unit: m.unit === 'm' ? 'm' : 'u',
      qty: Math.min(99999, qty),
    });
  }
  return out;
}

export function sanitizeTicket(raw: unknown): TicketRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const id = str(o.id).trim();
  const createdAt = str(o.createdAt);
  if (!id || !createdAt || isNaN(new Date(createdAt).getTime())) return null;

  const fields = emptyFields();
  for (const key of FIELD_KEYS) {
    if (key === 'iptv') {
      fields.iptv = o.iptv === 'si' || o.iptv === 'no' ? o.iptv : '';
    } else {
      Object.assign(fields, { [key]: str(o[key]) });
    }
  }
  const updatedRaw = str(o.updatedAt);
  const updatedAt =
    updatedRaw && !isNaN(new Date(updatedRaw).getTime()) ? updatedRaw : createdAt;

  return {
    ...fields,
    id,
    createdAt,
    updatedAt,
    materials: sanitizeMaterials(o.materials),
  };
}

/**
 * Normaliza unas preferencias guardadas o importadas.
 * `defaultWelcomed`: valor a usar si el objeto no trae el campo.
 */
export function sanitizeSettings(raw: unknown, defaultWelcomed: boolean): Settings {
  if (!raw || typeof raw !== 'object') {
    return {
      welcomed: defaultWelcomed,
      technician: '',
      faultTypes: [...DEFAULT_FAULT_TYPES],
      catalog: DEFAULT_CATALOG.map((m) => ({ ...m })),
    };
  }
  const o = raw as Record<string, unknown>;

  const faultTypes = Array.isArray(o.faultTypes)
    ? o.faultTypes
        .map((v) => str(v).trim())
        .filter((v, i, arr) => v.length > 0 && arr.indexOf(v) === i)
    : [...DEFAULT_FAULT_TYPES];

  const catalog: Material[] = [];
  if (Array.isArray(o.catalog)) {
    for (const item of o.catalog) {
      if (!item || typeof item !== 'object') continue;
      const m = item as Record<string, unknown>;
      const code = str(m.code).trim();
      const name = str(m.name).trim();
      if (!code || !name || catalog.some((c) => c.code.toLowerCase() === code.toLowerCase())) {
        continue;
      }
      catalog.push({ code, name, unit: m.unit === 'm' ? 'm' : 'u' });
    }
  }

  return {
    welcomed: typeof o.welcomed === 'boolean' ? o.welcomed : defaultWelcomed,
    technician: str(o.technician),
    faultTypes,
    catalog: catalog.length ? catalog : DEFAULT_CATALOG.map((m) => ({ ...m })),
  };
}

export function buildBackup(settings: Settings, tickets: TicketRecord[]): string {
  const data: BackupFile = {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    settings,
    tickets,
  };
  return JSON.stringify(data, null, 2);
}

export interface ParsedBackup {
  settings: Settings;
  tickets: TicketRecord[];
}

export function parseBackup(text: string): ParsedBackup | null {
  try {
    const data = JSON.parse(text) as Partial<BackupFile>;
    if (!data || data.app !== BACKUP_APP || !Array.isArray(data.tickets)) return null;
    const tickets: TicketRecord[] = [];
    const seen = new Set<string>();
    for (const raw of data.tickets) {
      const ticket = sanitizeTicket(raw);
      if (ticket && !seen.has(ticket.id)) {
        seen.add(ticket.id);
        tickets.push(ticket);
      }
    }
    return {
      settings: sanitizeSettings(data.settings, true),
      tickets,
    };
  } catch {
    return null;
  }
}
