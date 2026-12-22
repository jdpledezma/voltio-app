import { parseTicketText } from './parse';
import { emptyFields, type TicketMaterials, type TicketRecord } from './types';
import { FIELD_KEYS } from './types';

/** La versión anterior de Voltio guardaba sus datos en localStorage con este prefijo. */
const LEGACY_PREFIX = 'fieldtech.';

interface LegacyHistoryEntry {
  id?: string;
  date?: string;
  reportText?: string;
  summary?: {
    cliente?: string;
    contrato?: string;
    ticket?: string;
    falla?: string;
  };
}

interface LegacyUsageEntry {
  id?: string;
  date?: string;
  ticket?: string;
  cliente?: string;
  materials?: Array<{
    id?: string;
    name?: string;
    unit?: string;
    qty?: number;
  }>;
}

function readLegacy<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(LEGACY_PREFIX + key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function getLegacyHistory(): LegacyHistoryEntry[] {
  const history = readLegacy<LegacyHistoryEntry[]>('history');
  return Array.isArray(history) ? history : [];
}

/**
 * Cuántos tickets de la versión anterior hay disponibles para migrar.
 * Si se pasa la lista de IDs ya guardados, no cuenta los que ya se migraron.
 */
export function readLegacyInfo(existingIds?: ReadonlySet<string>): { tickets: number } {
  const usable = getLegacyHistory().filter(
    (h) => h && typeof h === 'object' && (h.reportText || h.summary),
  );
  if (!existingIds) return { tickets: usable.length };
  const pending = usable.filter((h) => !(h.id && existingIds.has(`legacy-${h.id}`)));
  return { tickets: pending.length };
}

/**
 * Convierte el historial de la app anterior (localStorage) en tickets nuevos.
 * Los materiales se toman de los registros de uso ("usage-v1").
 */
export function buildLegacyRecords(): TicketRecord[] {
  const history = getLegacyHistory();
  if (!history.length) return [];

  const usageRaw = readLegacy<LegacyUsageEntry[]>('usage-v1');
  const usage = Array.isArray(usageRaw) ? usageRaw.filter((u) => u && typeof u === 'object') : [];

  const records: TicketRecord[] = [];
  const usedIds = new Set<string>();

  history.forEach((h, index) => {
    if (!h || typeof h !== 'object') return;
    const parsed = parseTicketText(h.reportText ?? '');
    const fields = { ...emptyFields(), ...parsed };
    const summary = h.summary ?? {};

    if (!fields.ticket && summary.ticket) fields.ticket = String(summary.ticket).trim();
    if (!fields.cliente && summary.cliente) fields.cliente = String(summary.cliente).trim();
    if (!fields.contrato && summary.contrato) fields.contrato = String(summary.contrato).trim();
    if (!fields.tipoFalla && summary.falla) fields.tipoFalla = String(summary.falla).trim();

    if (!h.reportText && FIELD_KEYS.every((k) => !fields[k])) return;

    const parsedDate = h.date ? new Date(h.date) : null;
    const date = parsedDate && !isNaN(parsedDate.getTime()) ? parsedDate : new Date();
    const iso = date.toISOString();

    const match =
      usage.find(
        (u) => u.date === h.date && String(u.ticket ?? '') === String(summary.ticket ?? ''),
      ) ?? usage.find((u) => u.date === h.date);

    const materials: TicketMaterials[] = [];
    for (const m of match?.materials ?? []) {
      if (!m) continue;
      const code = String(m.id ?? '').trim();
      const name = String(m.name ?? '').trim();
      const qty = Number(m.qty);
      if (!code || !name || !Number.isFinite(qty) || qty <= 0) continue;
      materials.push({ code, name, unit: m.unit === 'm' ? 'm' : 'u', qty });
    }

    const baseId = h.id ? `legacy-${h.id}` : `legacy-${date.getTime()}-${index}`;
    let id = baseId;
    let suffix = 1;
    while (usedIds.has(id)) id = `${baseId}-${suffix++}`;
    usedIds.add(id);

    records.push({
      ...fields,
      id,
      createdAt: iso,
      updatedAt: iso,
      materials,
    });
  });

  return records;
}
