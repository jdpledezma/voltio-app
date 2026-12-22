import { computed, effect, signal } from '@preact/signals';
import { sanitizeSettings, type ParsedBackup } from '../lib/backup';
import { copyText, readClipboard } from '../lib/clipboard';
import {
  dbAddTickets,
  dbDeleteTicket,
  dbGetSettings,
  dbGetTickets,
  dbPutSettings,
  dbPutTicket,
  dbReplaceTickets,
} from '../lib/db';
import { DEFAULT_SETTINGS } from '../lib/defaults';
import { buildLegacyRecords, readLegacyInfo } from '../lib/legacy';
import { parseTicketText } from '../lib/parse';
import { buildReport } from '../lib/report';
import {
  FIELD_KEYS,
  emptyFields,
  type Settings,
  type TicketFields,
  type TicketMaterials,
  type TicketRecord,
} from '../lib/types';

export type Tab = 'inicio' | 'materiales' | 'historial';
export type ToastKind = 'success' | 'error' | 'info';

export interface Toast {
  id: number;
  message: string;
  kind: ToastKind;
}

// ---------------------------------------------------------------------------
// Estado global
// ---------------------------------------------------------------------------

export const ready = signal(false);
export const settings = signal<Settings>({ ...DEFAULT_SETTINGS });
export const tickets = signal<TicketRecord[]>([]);
export const tab = signal<Tab>('inicio');
export const welcomeVisible = signal(false);
export const settingsVisible = signal(false);
export const detailTicketId = signal<string | null>(null);
export const toasts = signal<Toast[]>([]);
export const legacyInfo = signal<{ tickets: number }>({ tickets: 0 });
export const canInstall = signal(false);

/** Campos del formulario de ticket. */
export const form = signal<TicketFields>(emptyFields());
export const rawText = signal('');
export const selectedMaterials = signal<Record<string, TicketMaterials>>({});
export const editingId = signal<string | null>(null);
export const tipoFallaOther = signal(false);
/** Campos recién autocompletados por "Extraer datos" (para resaltarlos). */
export const parsedFields = signal<Set<keyof TicketFields>>(new Set());

export const detailTicket = computed<TicketRecord | null>(() => {
  const id = detailTicketId.value;
  if (!id) return null;
  return tickets.value.find((t) => t.id === id) ?? null;
});

// ---------------------------------------------------------------------------
// Toasts
// ---------------------------------------------------------------------------

let toastSeq = 0;

export function toast(message: string, kind: ToastKind = 'info', ms = 2600): void {
  const id = ++toastSeq;
  toasts.value = [...toasts.value, { id, message, kind }];
  window.setTimeout(() => {
    toasts.value = toasts.value.filter((t) => t.id !== id);
  }, ms);
}

// ---------------------------------------------------------------------------
// Borrador del formulario (se conserva si se cierra la app)
// ---------------------------------------------------------------------------

interface DraftState {
  raw: string;
  fields: TicketFields;
  materials: Record<string, TicketMaterials>;
  editingId: string | null;
  tipoFallaOther: boolean;
}

const DRAFT_KEY = 'voltio.draft.v1';
let hydrated = false;
let draftTimer: number | undefined;

function discardDraft(): null {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    /* sin almacenamiento */
  }
  return null;
}

function readDraft(): DraftState | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<DraftState>;
    if (!data || typeof data !== 'object' || !data.fields) return discardDraft();

    const fields: TicketFields = { ...emptyFields(), ...(data.fields as Partial<TicketFields>) };
    if (fields.iptv !== 'si' && fields.iptv !== 'no') fields.iptv = '';

    const materials: Record<string, TicketMaterials> = {};
    if (data.materials && typeof data.materials === 'object') {
      for (const [key, value] of Object.entries(
        data.materials as Record<string, TicketMaterials>,
      )) {
        if (!value || typeof value !== 'object') continue;
        const qty = Number(value.qty);
        if (!Number.isFinite(qty) || qty <= 0) continue;
        const name = String(value.name ?? '').trim();
        if (!name) continue;
        const code = String(value.code ?? key).trim();
        materials[code] = {
          code,
          name,
          unit: value.unit === 'm' ? 'm' : 'u',
          qty: Math.min(99999, qty),
        };
      }
    }

    const hasText = FIELD_KEYS.some(
      (key) => key !== 'tecnicos' && String(fields[key] ?? '').trim().length > 0,
    );
    if (!data.raw && !data.editingId && !hasText && Object.keys(materials).length === 0) {
      return discardDraft();
    }

    return {
      raw: typeof data.raw === 'string' ? data.raw : '',
      fields,
      materials,
      editingId: typeof data.editingId === 'string' ? data.editingId : null,
      tipoFallaOther: !!data.tipoFallaOther,
    };
  } catch {
    return discardDraft();
  }
}

function saveDraftNow(): void {
  const snapshot: DraftState = {
    raw: rawText.value,
    fields: form.value,
    materials: selectedMaterials.value,
    editingId: editingId.value,
    tipoFallaOther: tipoFallaOther.value,
  };
  const hasText = FIELD_KEYS.some(
    (key) => key !== 'tecnicos' && String(snapshot.fields[key] ?? '').trim().length > 0,
  );
  const hasContent =
    snapshot.raw.trim().length > 0 ||
    snapshot.editingId !== null ||
    hasText ||
    Object.keys(snapshot.materials).length > 0;
  try {
    if (!hasContent) localStorage.removeItem(DRAFT_KEY);
    else localStorage.setItem(DRAFT_KEY, JSON.stringify(snapshot));
  } catch {
    /* almacenamiento lleno o no disponible */
  }
}

effect(() => {
  // Dependencias reactivas del borrador (se leen siempre para quedar suscrito
  // desde el inicio, incluso antes de terminar la hidratación).
  void rawText.value;
  void form.value;
  void selectedMaterials.value;
  void editingId.value;
  void tipoFallaOther.value;
  if (!hydrated) return;
  if (draftTimer !== undefined) window.clearTimeout(draftTimer);
  draftTimer = window.setTimeout(saveDraftNow, 300);
});

window.addEventListener('pagehide', () => {
  if (hydrated) saveDraftNow();
});

// ---------------------------------------------------------------------------
// Formulario
// ---------------------------------------------------------------------------

export function setField<K extends keyof TicketFields>(key: K, value: TicketFields[K]): void {
  form.value = { ...form.value, [key]: value };
  if (parsedFields.value.has(key)) {
    const next = new Set(parsedFields.value);
    next.delete(key);
    parsedFields.value = next;
  }
}

export function resetForm(): void {
  form.value = { ...emptyFields(), tecnicos: settings.value.technician || '' };
  rawText.value = '';
  selectedMaterials.value = {};
  editingId.value = null;
  tipoFallaOther.value = false;
  parsedFields.value = new Set();
}

export function setMaterialQty(code: string, qty: number): void {
  const current = selectedMaterials.value;
  const q = Number.isFinite(qty) ? Math.max(0, Math.min(99999, Math.round(qty))) : 0;
  if (q <= 0) {
    if (!(code in current)) return;
    const next = { ...current };
    delete next[code];
    selectedMaterials.value = next;
    return;
  }
  const info = current[code] ?? settings.value.catalog.find((m) => m.code === code);
  if (!info) return;
  selectedMaterials.value = {
    ...current,
    [code]: { code, name: info.name, unit: info.unit, qty: q },
  };
}

export function collectMaterials(): TicketMaterials[] {
  const order = new Map(settings.value.catalog.map((m, i) => [m.code, i]));
  return Object.values(selectedMaterials.value)
    .filter((m) => m.qty > 0)
    .sort(
      (a, b) =>
        (order.get(a.code) ?? Number.MAX_SAFE_INTEGER) -
          (order.get(b.code) ?? Number.MAX_SAFE_INTEGER) ||
        a.name.localeCompare(b.name, 'es'),
    )
    .map((m) => ({ code: m.code, name: m.name, unit: m.unit, qty: m.qty }));
}

/** Aplica los campos detectados por el parser. Devuelve cuántos se aplicaron. */
export function applyParsedData(parsed: Partial<TicketFields>): number {
  const keys = FIELD_KEYS.filter((key) => {
    const value = parsed[key];
    return typeof value === 'string' && value.trim().length > 0;
  });
  if (!keys.length) return 0;

  const next: TicketFields = { ...form.value };
  for (const key of keys) {
    if (key === 'iptv') {
      if (parsed.iptv === 'si' || parsed.iptv === 'no') next.iptv = parsed.iptv;
    } else if (key === 'tipoFalla') {
      const value = (parsed.tipoFalla ?? '').trim();
      if (!value) continue;
      const match = settings.value.faultTypes.find(
        (f) => f.toLowerCase() === value.toLowerCase(),
      );
      if (match) {
        next.tipoFalla = match;
        tipoFallaOther.value = false;
      } else {
        next.tipoFalla = value;
        tipoFallaOther.value = true;
      }
    } else {
      Object.assign(next, { [key]: String(parsed[key] ?? '').trim() });
    }
  }
  form.value = next;
  parsedFields.value = new Set(keys);
  window.setTimeout(() => {
    parsedFields.value = new Set();
  }, 2800);
  return keys.length;
}

export async function handlePasteFromClipboard(): Promise<boolean> {
  const text = await readClipboard();
  if (text === null) {
    toast('No se pudo leer el portapapeles. Pega manualmente.', 'error', 3400);
    return false;
  }
  if (!text.trim()) {
    toast('El portapapeles está vacío.', 'info');
    return false;
  }
  rawText.value = rawText.value.trim() ? `${rawText.value.trimEnd()}\n${text}` : text;
  toast('Texto pegado.');
  return true;
}

export function handleExtractData(): boolean {
  if (!rawText.value.trim()) {
    toast('Pega primero el mensaje del ticket.', 'error');
    return false;
  }
  const parsed = parseTicketText(rawText.value);
  const count = applyParsedData(parsed);
  if (!count) {
    toast('No se detectaron datos en el texto. Verifica el formato.', 'error', 3200);
    return false;
  }
  toast(`Datos extraídos: ${count} campo${count === 1 ? '' : 's'}.`, 'success');
  return true;
}

function makeId(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  return `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function generateTicket(): Promise<boolean> {
  const fields: TicketFields = { ...form.value };
  for (const key of FIELD_KEYS) {
    if (key === 'iptv') {
      fields.iptv = fields.iptv === 'si' || fields.iptv === 'no' ? fields.iptv : '';
    } else {
      Object.assign(fields, { [key]: String(fields[key] ?? '').trim() });
    }
  }

  if (!fields.ticket && !fields.cliente) {
    toast('Ingresa al menos el N° de ticket o el nombre del cliente.', 'error');
    return false;
  }

  const materials = collectMaterials();
  const now = new Date().toISOString();
  const editing = editingId.value;
  const previous = editing ? tickets.value.find((t) => t.id === editing) : undefined;

  const record: TicketRecord = {
    ...fields,
    id: previous ? previous.id : makeId(),
    createdAt: previous ? previous.createdAt : now,
    updatedAt: now,
    materials,
  };

  // Se inicia la copia de inmediato, mientras el navegador aún considera la acción del usuario.
  const report = buildReport(fields, materials);
  const copyPromise = copyText(report);

  try {
    await dbPutTicket(record);
  } catch (err) {
    console.error('Voltio: error guardando el ticket', err);
    void copyPromise;
    toast('No se pudo guardar el ticket. Revisa el espacio disponible en el dispositivo.', 'error', 4200);
    return false;
  }

  upsertTicket(record);
  const copied = await copyPromise;

  if (copied) {
    toast(previous ? 'Ticket actualizado. Reporte copiado.' : 'Reporte copiado al portapapeles.');
  } else {
    toast(
      previous
        ? 'Actualizado. Copia el reporte desde Historial.'
        : 'Guardado. Copia el reporte desde Historial.',
      'info',
      3600,
    );
  }

  resetForm();
  return true;
}

// ---------------------------------------------------------------------------
// Tickets
// ---------------------------------------------------------------------------

function sortTickets(list: TicketRecord[]): TicketRecord[] {
  return [...list].sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
}

function upsertTicket(record: TicketRecord): void {
  const exists = tickets.value.some((t) => t.id === record.id);
  tickets.value = sortTickets(
    exists
      ? tickets.value.map((t) => (t.id === record.id ? record : t))
      : [record, ...tickets.value],
  );
}

export function startEdit(record: TicketRecord): void {
  editingId.value = record.id;
  const fields = emptyFields();
  for (const key of FIELD_KEYS) {
    if (key === 'iptv') {
      fields.iptv = record.iptv === 'si' || record.iptv === 'no' ? record.iptv : '';
    } else {
      Object.assign(fields, { [key]: String(record[key] ?? '') });
    }
  }
  form.value = fields;
  rawText.value = '';
  const materials: Record<string, TicketMaterials> = {};
  for (const m of record.materials) {
    if (m && m.qty > 0) materials[m.code] = { ...m };
  }
  selectedMaterials.value = materials;
  tipoFallaOther.value =
    !!record.tipoFalla &&
    !settings.value.faultTypes.some((f) => f.toLowerCase() === record.tipoFalla.toLowerCase());
  parsedFields.value = new Set();
  detailTicketId.value = null;
  settingsVisible.value = false;
  tab.value = 'inicio';
  window.scrollTo({ top: 0 });
}

export function switchTab(next: Tab): void {
  tab.value = next;
  window.scrollTo({ top: 0 });
}

export async function deleteTicket(id: string): Promise<void> {
  try {
    await dbDeleteTicket(id);
  } catch (err) {
    console.error('Voltio: error eliminando el ticket', err);
    toast('No se pudo eliminar el ticket.', 'error');
    return;
  }
  tickets.value = tickets.value.filter((t) => t.id !== id);
  if (editingId.value === id) resetForm();
  if (detailTicketId.value === id) detailTicketId.value = null;
  toast('Ticket eliminado.', 'info');
}

export async function copyTicketReport(record: TicketRecord): Promise<void> {
  const report = buildReport(record, record.materials);
  const ok = await copyText(report);
  toast(ok ? 'Reporte copiado al portapapeles.' : 'No se pudo copiar el reporte.', ok ? 'success' : 'error');
}

// ---------------------------------------------------------------------------
// Ajustes
// ---------------------------------------------------------------------------

export async function updateSettings(patch: Partial<Settings>): Promise<void> {
  const next: Settings = { ...settings.value, ...patch };
  settings.value = next;
  try {
    await dbPutSettings(next);
  } catch (err) {
    console.error('Voltio: error guardando ajustes', err);
    toast('No se pudieron guardar los ajustes.', 'error');
  }
}

export function completeWelcome(): void {
  welcomeVisible.value = false;
  if (!settings.value.welcomed) void updateSettings({ welcomed: true });
}

export function replayWelcome(): void {
  settingsVisible.value = false;
  welcomeVisible.value = true;
}

// ---------------------------------------------------------------------------
// Respaldo / importación / migración
// ---------------------------------------------------------------------------

export async function importBackupData(data: ParsedBackup): Promise<void> {
  try {
    await dbReplaceTickets(data.tickets);
    const nextSettings: Settings = { ...data.settings, welcomed: true };
    await dbPutSettings(nextSettings);
    tickets.value = sortTickets(data.tickets);
    settings.value = nextSettings;
    resetForm();
    detailTicketId.value = null;
    toast(
      `Respaldo importado: ${data.tickets.length} ticket${data.tickets.length === 1 ? '' : 's'}.`,
      'success',
      3200,
    );
  } catch (err) {
    console.error('Voltio: error importando respaldo', err);
    toast('No se pudo importar el respaldo.', 'error', 3600);
  }
}

export async function migrateLegacyData(): Promise<void> {
  try {
    const records = buildLegacyRecords().filter((r) => !tickets.value.some((t) => t.id === r.id));
    const existingIds = new Set(tickets.value.map((t) => t.id));
    if (!records.length) {
      legacyInfo.value = readLegacyInfo(existingIds);
      toast('No hay datos nuevos por migrar.', 'info');
      return;
    }
    await dbAddTickets(records);
    tickets.value = sortTickets([...tickets.value, ...records]);
    legacyInfo.value = readLegacyInfo(new Set(tickets.value.map((t) => t.id)));
    toast(
      `Se migraron ${records.length} ticket${records.length === 1 ? '' : 's'} de la app anterior.`,
      'success',
      3500,
    );
  } catch (err) {
    console.error('Voltio: error migrando datos', err);
    toast('No se pudieron migrar los datos anteriores.', 'error', 3600);
  }
}

// ---------------------------------------------------------------------------
// Instalación (PWA)
// ---------------------------------------------------------------------------

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

let deferredInstallPrompt: BeforeInstallPromptEvent | null = null;

export function setupInstallPrompt(): () => void {
  const onPrompt = (event: Event) => {
    event.preventDefault();
    deferredInstallPrompt = event as BeforeInstallPromptEvent;
    canInstall.value = true;
  };
  const onInstalled = () => {
    deferredInstallPrompt = null;
    canInstall.value = false;
    toast('Voltio se instaló en tu dispositivo.', 'success');
  };
  window.addEventListener('beforeinstallprompt', onPrompt);
  window.addEventListener('appinstalled', onInstalled);
  return () => {
    window.removeEventListener('beforeinstallprompt', onPrompt);
    window.removeEventListener('appinstalled', onInstalled);
  };
}

export async function promptInstall(): Promise<void> {
  if (!deferredInstallPrompt) {
    toast('Usa el menú del navegador para instalar Voltio.', 'info', 3600);
    return;
  }
  const evt = deferredInstallPrompt;
  try {
    await evt.prompt();
    const choice = await evt.userChoice;
    deferredInstallPrompt = null;
    canInstall.value = false;
    if (choice.outcome === 'accepted') toast('Instalando Voltio...', 'success');
  } catch {
    toast('No se pudo abrir la instalación. Usa el menú del navegador.', 'error');
  }
}

// ---------------------------------------------------------------------------
// Inicialización
// ---------------------------------------------------------------------------

let initialized = false;

export async function initApp(): Promise<void> {
  if (initialized) return;
  initialized = true;

  try {
    const stored = await dbGetSettings();
    settings.value = stored
      ? sanitizeSettings(stored, true)
      : sanitizeSettings(undefined, false);
    tickets.value = sortTickets(await dbGetTickets());
  } catch (err) {
    console.error('Voltio: no se pudo abrir IndexedDB', err);
    toast(
      'No se pudo abrir el almacenamiento local. Los datos podrían no guardarse.',
      'error',
      5000,
    );
  }

  legacyInfo.value = readLegacyInfo(new Set(tickets.value.map((t) => t.id)));

  const draft = readDraft();
  if (draft) {
    form.value = draft.fields;
    rawText.value = draft.raw;
    selectedMaterials.value = draft.materials;
    editingId.value = draft.editingId;
    tipoFallaOther.value = draft.tipoFallaOther;
    if (editingId.value && !tickets.value.some((t) => t.id === editingId.value)) {
      editingId.value = null;
    }
  } else {
    resetForm();
  }

  welcomeVisible.value = !settings.value.welcomed;
  ready.value = true;
  hydrated = true;
}
