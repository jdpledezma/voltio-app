import { DEFAULT_CATALOG, DEFAULT_FAULT_TYPES } from './defaults';
import { FIELD_KEYS, emptyFields, type Material, type Settings, type TicketMaterials, type TicketRecord } from './types';

export const BACKUP_APP = 'voltio';
export const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 15 * 1024 * 1024;
export const MAX_BACKUP_TICKETS = 50_000;
export const MAX_TICKET_MATERIALS = 500;

const LIMITS = {
  id: 100,
  field: 500,
  longField: 5_000,
  materialCode: 100,
  materialName: 200,
  faultType: 120,
  technician: 120,
} as const;

const LONG_FIELDS = new Set<keyof TicketRecord>(['observacion', 'correctivos']);

export interface BackupFile {
  app: 'voltio';
  version: number;
  exportedAt: string;
  settings: Settings;
  tickets: TicketRecord[];
}

function str(value: unknown, max: number = LIMITS.field): string {
  return typeof value === 'string' ? value.slice(0, max) : '';
}

export function sanitizeMaterials(raw: unknown): TicketMaterials[] {
  if (!Array.isArray(raw)) return [];
  const out: TicketMaterials[] = [];
  for (const item of raw) {
    if (out.length >= MAX_TICKET_MATERIALS) break;
    if (!item || typeof item !== 'object') continue;
    const m = item as Record<string, unknown>;
    const code = str(m.code, LIMITS.materialCode).trim();
    const name = str(m.name, LIMITS.materialName).trim();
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
  const id = str(o.id, LIMITS.id).trim();
  const createdAt = str(o.createdAt, 60);
  if (!id || !createdAt || isNaN(new Date(createdAt).getTime())) return null;

  const fields = emptyFields();
  for (const key of FIELD_KEYS) {
    if (key === 'iptv') {
      fields.iptv = o.iptv === 'si' || o.iptv === 'no' ? o.iptv : '';
    } else {
      const max = LONG_FIELDS.has(key) ? LIMITS.longField : LIMITS.field;
      Object.assign(fields, { [key]: str(o[key], max) });
    }
  }
  const updatedRaw = str(o.updatedAt, 60);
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
      technician2: '',
      faultTypes: [...DEFAULT_FAULT_TYPES],
      catalog: DEFAULT_CATALOG.map((m) => ({ ...m })),
    };
  }
  const o = raw as Record<string, unknown>;

  const faultTypes: string[] = [];
  const seenFaults = new Set<string>();
  if (Array.isArray(o.faultTypes)) {
    for (const rawFault of o.faultTypes) {
      const value = str(rawFault, LIMITS.faultType).trim();
      const key = value.toLowerCase();
      if (!value || seenFaults.has(key)) continue;
      seenFaults.add(key);
      faultTypes.push(value);
    }
  }

  const catalog: Material[] = [];
  const seenCodes = new Set<string>();
  if (Array.isArray(o.catalog)) {
    for (const item of o.catalog) {
      if (catalog.length >= 1_000) break;
      if (!item || typeof item !== 'object') continue;
      const m = item as Record<string, unknown>;
      const code = str(m.code, LIMITS.materialCode).trim();
      const name = str(m.name, LIMITS.materialName).trim();
      const key = code.toLowerCase();
      if (!code || !name || seenCodes.has(key)) continue;
      seenCodes.add(key);
      catalog.push({ code, name, unit: m.unit === 'm' ? 'm' : 'u' });
    }
  }

  return {
    welcomed: typeof o.welcomed === 'boolean' ? o.welcomed : defaultWelcomed,
    technician: str(o.technician, LIMITS.technician).trim(),
    technician2: str(o.technician2, LIMITS.technician).trim(),
    faultTypes: faultTypes.length ? faultTypes : [...DEFAULT_FAULT_TYPES],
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
  if (typeof text !== 'string' || text.length === 0 || text.length > MAX_BACKUP_BYTES) return null;
  try {
    const data = JSON.parse(text) as Partial<BackupFile>;
    if (!data || data.app !== BACKUP_APP || !Array.isArray(data.tickets)) return null;
    const version = typeof data.version === 'number' ? data.version : 1;
    if (!Number.isInteger(version) || version < 1 || version > BACKUP_VERSION) return null;
    if (data.tickets.length > MAX_BACKUP_TICKETS) return null;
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

/** Huella barata para saber si los tickets cambiaron desde el último respaldo. */
export function ticketsFingerprint(tickets: TicketRecord[]): string {
  let max = '';
  for (const ticket of tickets) {
    const stamp = ticket.updatedAt || ticket.createdAt || '';
    if (stamp > max) max = stamp;
  }
  return `${tickets.length}:${max}`;
}
