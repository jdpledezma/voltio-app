import { computed, effect, signal } from '@preact/signals';
import {
  buildBackup,
  parseBackup,
  sanitizeSettings,
  ticketsFingerprint,
  type ParsedBackup,
} from '../lib/backup';
import { copyText, readClipboard } from '../lib/clipboard';
import { localDateKey } from '../lib/dates';
import {
  checkPersistedStorage,
  dbAddTickets,
  dbDeleteTicket,
  dbGetBackupMeta,
  dbGetSettings,
  dbGetTickets,
  dbImportBackup,
  dbPutBackupMeta,
  dbPutSettings,
  dbPutTicket,
  getStorageEstimate,
  requestPersistedStorage,
} from '../lib/db';
import { DEFAULT_SETTINGS } from '../lib/defaults';
import { downloadText } from '../lib/download';
import { buildLegacyRecords, readLegacyInfo } from '../lib/legacy';
import { parseTicketText } from '../lib/parse';
import { buildReport } from '../lib/report';
import { shareOrCopyText } from '../lib/share';
import {
  EMPTY_BACKUP_META,
  FIELD_KEYS,
  emptyFields,
  type BackupMeta,
  type Settings,
  type TicketFields,
  type TicketMaterials,
  type TicketRecord,
} from '../lib/types';

export type Tab = 'inicio' | 'materiales' | 'historial';
export type ToastKind = 'success' | 'error' | 'info';
export type SaveState = 'idle' | 'saving' | 'saved' | 'error';
export type OverlayKind = 'detail' | 'settings' | 'material' | 'parseReview';
export type FormErrorKey = 'ticket' | 'cliente';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface Toast {
  id: number;
  message: string;
  kind: ToastKind;
  action?: ToastAction;
}

export interface GeneratedInfo {
  record: TicketRecord;
  report: string;
  copied: boolean;
  mode: 'created' | 'updated';
}

// ---------------------------------------------------------------------------
// Estado global
// ---------------------------------------------------------------------------

export const ready = signal(false);
export const storageError = signal<string | null>(null);
export const settings = signal<Settings>({ ...DEFAULT_SETTINGS });
export const tickets = signal<TicketRecord[]>([]);
export const tab = signal<Tab>('inicio');
export const welcomeVisible = signal(false);
export const settingsVisible = signal(false);
export const detailTicketId = signal<string | null>(null);
export const materialModalOpen = signal(false);
export const parseReview = signal<Partial<TicketFields> | null>(null);
export const lastGenerated = signal<GeneratedInfo | null>(null);
export const toasts = signal<Toast[]>([]);
export const legacyInfo = signal<{ tickets: number }>({ tickets: 0 });
export const canInstall = signal(false);
export const backupMeta = signal<BackupMeta>({ ...EMPTY_BACKUP_META });
export const storagePersisted = signal<boolean | null>(null);
export const storageInfo = signal<{ usage: number; quota: number } | null>(null);
export const settingsSaveState = signal<SaveState>('idle');

/** Campos del formulario de ticket. */
export const form = signal<TicketFields>(emptyFields());
export const rawText = signal('');
export const selectedMaterials = signal<Record<string, TicketMaterials>>({});
export const editingId = signal<string | null>(null);
export const tipoFallaOther = signal(false);
export const formErrors = signal<Partial<Record<FormErrorKey, string>>>({});
/** Campos recién autocompletados por "Extraer datos" (para resaltarlos). */
export const parsedFields = signal<Set<keyof TicketFields>>(new Set());

export const detailTicket = computed<TicketRecord | null>(() => {
  const id = detailTicketId.value;
  if (!id) return null;
  return tickets.value.find((t) => t.id === id) ?? null;
});

/** Hay tickets cuyo contenido cambió después del último respaldo manual. */
export const backupDirty = computed(() => {
  const list = tickets.value;
  if (!list.length) return false;
  return backupMeta.value.lastBackupFingerprint !== ticketsFingerprint(list);
});

// ---------------------------------------------------------------------------
// Historial de overlays (botón atrás físico / del navegador)
// ---------------------------------------------------------------------------

interface VoltioHistoryState {
  __voltioTab?: Tab;
  __voltioOverlay?: OverlayKind;
  [key: string]: unknown;
}

let activeOverlay: OverlayKind | null = null;

function currentHistoryState(): VoltioHistoryState {
  const raw = window.history.state;
  return raw && typeof raw === 'object' ? (raw as VoltioHistoryState) : {};
}

function isTab(value: unknown): value is Tab {
  return value === 'inicio' || value === 'materiales' || value === 'historial';
}

function tabFromHash(): Tab {
  const hash = window.location.hash.replace('#', '').toLowerCase();
  return hash === 'historial' || hash === 'materiales' ? hash : 'inicio';
}

function tabFromLocation(): Tab {
  const fromState = currentHistoryState().__voltioTab;
  return isTab(fromState) ? fromState : tabFromHash();
}

function tabUrl(next: Tab): string {
  return next === 'inicio'
    ? `${window.location.pathname}${window.location.search}`
    : `${window.location.pathname}${window.location.search}#${next}`;
}

function closeOverlaySignals(kind: OverlayKind): void {
  if (kind === 'detail') detailTicketId.value = null;
  else if (kind === 'settings') settingsVisible.value = false;
  else if (kind === 'material') materialModalOpen.value = false;
  else if (kind === 'parseReview') parseReview.value = null;
}

function pushOverlay(kind: OverlayKind): void {
  if (activeOverlay === kind) return;
  window.history.pushState(
    { ...currentHistoryState(), __voltioTab: tab.value, __voltioOverlay: kind },
    '',
  );
  activeOverlay = kind;
}

/** Cierra el overlay activo y deja la entrada actual apuntando a la pestaña visible. */
function dropActiveOverlay(): void {
  if (!activeOverlay) return;
  const kind = activeOverlay;
  activeOverlay = null;
  closeOverlaySignals(kind);
  const state = { ...currentHistoryState(), __voltioTab: tab.value };
  delete state.__voltioOverlay;
  window.history.replaceState(state, '', window.location.href);
}

function replaceTabHistory(next: Tab): void {
  tab.value = next;
  const state = { ...currentHistoryState(), __voltioTab: next };
  delete state.__voltioOverlay;
  window.history.replaceState(state, '', tabUrl(next));
}

/** Cierra un overlay respetando el historial para que "atrás" y la UI coincidan. */
export function dismissOverlay(kind: OverlayKind): void {
  if (activeOverlay === kind && currentHistoryState().__voltioOverlay === kind) {
    // popstate se encarga de cerrar la señal activa y de recalcular la pestaña.
    window.history.back();
    return;
  }
  if (activeOverlay === kind) activeOverlay = null;
  closeOverlaySignals(kind);
}

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    if (activeOverlay) {
      const kind = activeOverlay;
      activeOverlay = null;
      closeOverlaySignals(kind);
    }
    tab.value = tabFromLocation();
  });
}

export function openTicketDetail(id: string): void {
  detailTicketId.value = id;
  pushOverlay('detail');
}

export function openSettings(): void {
  settingsVisible.value = true;
  pushOverlay('settings');
}

export function openMaterialModal(): void {
  materialModalOpen.value = true;
  pushOverlay('material');
}

export function closeParseReview(): void {
  dismissOverlay('parseReview');
}

// ---------------------------------------------------------------------------
// Toasts
// ---------------------------------------------------------------------------

let toastSeq = 0;

export function toast(
  message: string,
  kind: ToastKind = 'info',
  ms = 2800,
  action?: ToastAction,
): void {
  const id = ++toastSeq;
  toasts.value = [...toasts.value, { id, message, kind, action }];
  const duration = action ? Math.max(ms, 8000) : kind === 'error' ? Math.max(ms, 4200) : ms;
  window.setTimeout(() => {
    toasts.value = toasts.value.filter((t) => t.id !== id);
  }, duration);
}

export function dismissToast(id: number): void {
  toasts.value = toasts.value.filter((t) => t.id !== id);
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

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && hydrated) {
    saveDraftNow();
    if (settingsDirty) void flushSettings();
  }
});

// ---------------------------------------------------------------------------
// Formulario
// ---------------------------------------------------------------------------

export function setField<K extends keyof TicketFields>(key: K, value: TicketFields[K]): void {
  form.value = { ...form.value, [key]: value };
  if (key === 'ticket' && formErrors.value.ticket) {
    const next = { ...formErrors.value };
    delete next.ticket;
    formErrors.value = next;
  } else if (key === 'cliente' && formErrors.value.cliente) {
    const next = { ...formErrors.value };
    delete next.cliente;
    formErrors.value = next;
  }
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
  formErrors.value = {};
  parseReview.value = null;
}

/** Vuelve al formulario limpio desde la pantalla de éxito. */
export function startNewTicket(): void {
  lastGenerated.value = null;
  resetForm();
  window.scrollTo({ top: 0 });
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

/** Agrega un material que no está en el catálogo (código escrito a mano). */
export function addCustomMaterial(codeInput: string, nameInput: string, unit: TicketMaterials['unit']): boolean {
  const code = codeInput.trim().toUpperCase().slice(0, 100);
  const name = nameInput.trim().slice(0, 200);
  if (!code || !name) return false;
  const catalogMatch = settings.value.catalog.find((m) => m.code.toLowerCase() === code.toLowerCase());
  if (catalogMatch) {
    setMaterialQty(catalogMatch.code, (selectedMaterials.value[catalogMatch.code]?.qty ?? 0) + 1);
    return true;
  }
  const current = selectedMaterials.value;
  selectedMaterials.value = {
    ...current,
    [code]: {
      code,
      name,
      unit,
      qty: (current[code]?.qty ?? 0) + 1,
    },
  };
  return true;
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
  formErrors.value = {};
  window.setTimeout(() => {
    parsedFields.value = new Set();
  }, 3600);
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

/** Analiza el texto y abre la revisión; no sobrescribe el formulario todavía. */
export function handleExtractData(): boolean {
  if (!rawText.value.trim()) {
    toast('Pega primero el mensaje del ticket.', 'error');
    return false;
  }
  const parsed = parseTicketText(rawText.value);
  const count = FIELD_KEYS.filter((key) => String(parsed[key] ?? '').trim().length > 0).length;
  if (!count) {
    toast('No se detectaron datos en el texto. Verifica el formato.', 'error', 3600);
    return false;
  }
  parseReview.value = parsed;
  pushOverlay('parseReview');
  return true;
}

export function confirmParsedData(selected?: Partial<TicketFields>): void {
  const parsed = selected ?? parseReview.value;
  if (!parsed) {
    parseReview.value = null;
    dismissOverlay('parseReview');
    return;
  }
  const count = applyParsedData(parsed);
  parseReview.value = null;
  dismissOverlay('parseReview');
  toast(
    count
      ? `${count} campo${count === 1 ? '' : 's'} aplicado${count === 1 ? '' : 's'}. Revisa y ajusta si hace falta.`
      : 'No había campos para aplicar.',
    count ? 'success' : 'info',
  );
}

function makeId(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  return `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function validateFields(fields: TicketFields): Partial<Record<FormErrorKey, string>> {
  const errors: Partial<Record<FormErrorKey, string>> = {};
  if (!fields.ticket.trim() && !fields.cliente.trim()) {
    errors.ticket = 'Ingresa el N° de ticket o el nombre del cliente.';
    errors.cliente = 'Falta el nombre del cliente o el N° de ticket.';
  }
  return errors;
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

  const errors = validateFields(fields);
  if (Object.keys(errors).length) {
    formErrors.value = errors;
    toast(errors.ticket ?? 'Completa los datos mínimos del ticket.', 'error');
    window.setTimeout(() => {
      // En el DOM el cliente aparece antes que el número de ticket.
      const target = document.getElementById(
        errors.cliente ? 'field-cliente' : 'field-ticket',
      );
      target?.focus({ preventScroll: false });
    }, 0);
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

  // Primero persistimos: nunca compartimos un reporte que no se haya guardado.
  try {
    await dbPutTicket(record);
  } catch (err) {
    console.error('Voltio: error guardando el ticket', err);
    toast('No se pudo guardar el ticket. Revisa el espacio disponible en el dispositivo.', 'error', 4600);
    return false;
  }

  upsertTicket(record);
  notifySync('tickets');

  const report = buildReport(fields, materials);
  const copied = await copyText(report);
  lastGenerated.value = {
    record,
    report,
    copied,
    mode: previous ? 'updated' : 'created',
  };

  if (copied) {
    toast(previous ? 'Ticket actualizado. Reporte copiado.' : 'Reporte copiado al portapapeles.');
  } else {
    toast(
      previous
        ? 'Actualizado. Comparte o copia el reporte desde aquí.'
        : 'Guardado. Comparte o copia el reporte desde aquí.',
      'info',
      3600,
    );
  }

  resetForm();
  return true;
}

export async function shareGeneratedReport(): Promise<void> {
  const info = lastGenerated.value;
  if (!info) return;
  const result = await shareOrCopyText('Reporte Voltio', info.report);
  if (result === 'copied') {
    lastGenerated.value = { ...info, copied: true };
    toast('El sistema no tiene compartir; reporte copiado.', 'success', 3200);
  } else if (result === 'failed') {
    toast('No se pudo compartir ni copiar el reporte.', 'error');
  }
}

export async function copyGeneratedReport(): Promise<void> {
  const info = lastGenerated.value;
  if (!info) return;
  const ok = await copyText(info.report);
  if (ok) lastGenerated.value = { ...info, copied: true };
  toast(ok ? 'Reporte copiado al portapapeles.' : 'No se pudo copiar el reporte.', ok ? 'success' : 'error');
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
  dropActiveOverlay();
  replaceTabHistory('inicio');
  lastGenerated.value = null;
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
  formErrors.value = {};
  window.scrollTo({ top: 0 });
}

export function switchTab(next: Tab): void {
  if (next === tab.value) return;
  tab.value = next;
  window.history.pushState(
    { ...currentHistoryState(), __voltioTab: next },
    '',
    tabUrl(next),
  );
  window.scrollTo({ top: 0 });
}

async function restoreDeletedTicket(record: TicketRecord): Promise<void> {
  try {
    await dbPutTicket(record);
  } catch (err) {
    console.error('Voltio: error restaurando el ticket', err);
    toast('No se pudo recuperar el ticket. Revisa el espacio disponible.', 'error', 4600);
    return;
  }
  upsertTicket(record);
  notifySync('tickets');
  toast('Ticket recuperado.', 'success');
}

export async function deleteTicket(id: string): Promise<void> {
  const previous = tickets.value.find((t) => t.id === id);
  if (!previous) return;
  try {
    await dbDeleteTicket(id);
  } catch (err) {
    console.error('Voltio: error eliminando el ticket', err);
    toast('No se pudo eliminar el ticket.', 'error');
    return;
  }
  tickets.value = tickets.value.filter((t) => t.id !== id);
  notifySync('tickets');
  if (editingId.value === id) resetForm();
  if (detailTicketId.value === id) dropActiveOverlay();
  toast('Ticket eliminado.', 'info', 6000, {
    label: 'Deshacer',
    onClick: () => {
      void restoreDeletedTicket(previous);
    },
  });
}

export async function copyTicketReport(record: TicketRecord): Promise<void> {
  const report = buildReport(record, record.materials);
  const ok = await copyText(report);
  toast(ok ? 'Reporte copiado al portapapeles.' : 'No se pudo copiar el reporte.', ok ? 'success' : 'error');
}

export async function shareTicketReport(record: TicketRecord): Promise<void> {
  const report = buildReport(record, record.materials);
  const result = await shareOrCopyText('Reporte Voltio', report);
  if (result === 'copied') toast('El sistema no tiene compartir; reporte copiado.', 'success', 3200);
  else if (result === 'failed') toast('No se pudo compartir ni copiar el reporte.', 'error');
  else if (result === 'shared') toast('Reporte compartido.', 'success');
}

// ---------------------------------------------------------------------------
// Ajustes (cola de escritura con debounce y estado visible)
// ---------------------------------------------------------------------------

let settingsTimer: number | undefined;
let settingsSaving: Promise<boolean> | null = null;
let settingsDirty = false;

async function runSettingsSaveLoop(): Promise<boolean> {
  while (settingsDirty) {
    const snapshot = settings.value;
    settingsDirty = false;
    settingsSaveState.value = 'saving';
    try {
      await dbPutSettings(snapshot);
    } catch (err) {
      console.error('Voltio: error guardando ajustes', err);
      settingsDirty = true;
      settingsSaveState.value = 'error';
      toast('No se pudieron guardar los ajustes. Revisa el espacio disponible.', 'error', 4600);
      return false;
    }
  }
  settingsSaveState.value = 'saved';
  notifySync('settings');
  return true;
}

export async function flushSettings(): Promise<boolean> {
  if (settingsTimer !== undefined) {
    window.clearTimeout(settingsTimer);
    settingsTimer = undefined;
  }
  if (!settingsDirty) return settingsSaveState.value !== 'error';
  if (settingsSaving) return settingsSaving;
  settingsSaving = runSettingsSaveLoop().finally(() => {
    settingsSaving = null;
  });
  return settingsSaving;
}

/** Reintenta un guardado de ajustes que había fallado. */
export function retrySettingsSave(): Promise<boolean> {
  if (settingsSaveState.value === 'error') settingsSaveState.value = 'saving';
  return flushSettings();
}

/**
 * Actualiza ajustes de forma optimista. Por defecto fuerza el guardado;
 * los campos de texto usan `immediate: false` para no escribir en cada tecla.
 */
export function updateSettings(
  patch: Partial<Settings>,
  options: { immediate?: boolean } = {},
): Promise<boolean> {
  settings.value = { ...settings.value, ...patch };
  settingsDirty = true;
  if (settingsSaveState.value !== 'saving') settingsSaveState.value = 'saving';
  if (options.immediate === false) {
    if (settingsTimer !== undefined) window.clearTimeout(settingsTimer);
    settingsTimer = window.setTimeout(() => {
      void flushSettings();
    }, 350);
    return Promise.resolve(true);
  }
  return flushSettings();
}

// ---------------------------------------------------------------------------
// Persistencia de almacenamiento
// ---------------------------------------------------------------------------

export async function refreshStorageInfo(): Promise<void> {
  const [persisted, estimate] = await Promise.all([checkPersistedStorage(), getStorageEstimate()]);
  storagePersisted.value = persisted;
  storageInfo.value = estimate;
}

export async function enablePersistentStorage(): Promise<void> {
  const persisted = await requestPersistedStorage();
  storagePersisted.value = persisted;
  if (persisted) toast('Almacenamiento protegido contra limpieza automática.', 'success', 3200);
  else toast('El navegador no concedió almacenamiento persistente. Exporta respaldos con frecuencia.', 'info', 4200);
}

export function completeWelcome(technicianName = ''): void {
  welcomeVisible.value = false;
  const name = technicianName.trim();
  void updateSettings(name ? { welcomed: true, technician: name } : { welcomed: true });
  void enablePersistentStorage();
  void refreshStorageInfo();
}

export function replayWelcome(): void {
  dropActiveOverlay();
  welcomeVisible.value = true;
}

// ---------------------------------------------------------------------------
// Respaldo / importación / migración
// ---------------------------------------------------------------------------

export function backupFilename(now = new Date()): string {
  return `voltio-respaldo-${localDateKey(now)}.json`;
}

function writeBackupFile(filename: string, markAsBackup: boolean, silent = false): boolean {
  try {
    const json = buildBackup(settings.value, tickets.value);
    downloadText(filename, json, 'application/json');
    if (markAsBackup) {
      const meta: BackupMeta = {
        lastBackupAt: new Date().toISOString(),
        lastBackupFingerprint: ticketsFingerprint(tickets.value),
      };
      backupMeta.value = meta;
      void dbPutBackupMeta(meta).catch((err) => {
        console.error('Voltio: no se pudo guardar la fecha de respaldo', err);
      });
    }
    if (!silent) toast('Respaldo exportado.', 'success');
    return true;
  } catch (err) {
    console.error('Voltio: error exportando respaldo', err);
    if (!silent) toast('No se pudo generar el respaldo.', 'error');
    return false;
  }
}

export function exportBackup(): void {
  writeBackupFile(backupFilename(), true);
}

/**
 * Descarga una copia de los datos actuales antes de una importación destructiva.
 * No actualiza la fecha del último respaldo porque es una red de seguridad, no el respaldo habitual.
 */
export function exportPreImportBackup(): boolean {
  const now = new Date();
  const time = [now.getHours(), now.getMinutes(), now.getSeconds()]
    .map((part) => String(part).padStart(2, '0'))
    .join('');
  return writeBackupFile(`voltio-antes-de-importar-${localDateKey(now)}-${time}.json`, false, true);
}

export async function importBackupText(text: string): Promise<boolean> {
  const parsed = parseBackup(text);
  if (!parsed) {
    toast('El archivo no es un respaldo válido o compatible de Voltio.', 'error', 3800);
    return false;
  }
  await importBackupData(parsed);
  return storageError.value === null;
}

export async function importBackupData(data: ParsedBackup): Promise<boolean> {
  try {
    // Evita que un guardado de ajustes en curso pise los ajustes importados.
    if (settingsTimer !== undefined) {
      window.clearTimeout(settingsTimer);
      settingsTimer = undefined;
    }
    if (settingsSaving) await settingsSaving.catch(() => false);
    settingsDirty = false;

    const nextSettings: Settings = { ...data.settings, welcomed: true };
    const importedMeta: BackupMeta = {
      lastBackupAt: new Date().toISOString(),
      lastBackupFingerprint: ticketsFingerprint(data.tickets),
    };
    // Una única transacción: tickets + ajustes + metadatos o nada.
    await dbImportBackup(data.tickets, nextSettings, importedMeta);
    settingsSaveState.value = 'idle';
    tickets.value = sortTickets(data.tickets);
    settings.value = nextSettings;
    backupMeta.value = importedMeta;
    dropActiveOverlay();
    resetForm();
    detailTicketId.value = null;
    lastGenerated.value = null;
    notifySync('all');
    toast(
      `Respaldo importado: ${data.tickets.length} ticket${data.tickets.length === 1 ? '' : 's'}.`,
      'success',
      3200,
    );
    return true;
  } catch (err) {
    console.error('Voltio: error importando respaldo', err);
    toast('No se pudo importar el respaldo. Tus datos anteriores no se modificaron.', 'error', 4400);
    return false;
  }
}

export async function migrateLegacyData(): Promise<void> {
  try {
    const existingIds = new Set(tickets.value.map((t) => t.id));
    const records = buildLegacyRecords().filter((r) => !existingIds.has(r.id));
    if (!records.length) {
      legacyInfo.value = readLegacyInfo(existingIds);
      toast('No hay datos nuevos por migrar.', 'info');
      return;
    }
    await dbAddTickets(records);
    tickets.value = sortTickets([...tickets.value, ...records]);
    legacyInfo.value = readLegacyInfo(new Set(tickets.value.map((t) => t.id)));
    notifySync('tickets');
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
// Sincronización entre pestañas
// ---------------------------------------------------------------------------

type SyncKind = 'tickets' | 'settings' | 'all';
let syncChannel: BroadcastChannel | null = null;
let syncStarted = false;

function notifySync(kind: SyncKind): void {
  try {
    syncChannel?.postMessage({ app: 'voltio', kind });
  } catch {
    /* sin BroadcastChannel */
  }
}

function startSync(): void {
  if (syncStarted || typeof BroadcastChannel === 'undefined') return;
  syncStarted = true;
  syncChannel = new BroadcastChannel('voltio-sync');
  syncChannel.onmessage = async (event: MessageEvent) => {
    const data = event.data as { app?: string; kind?: SyncKind } | null;
    if (!data || data.app !== 'voltio' || !data.kind || !hydrated) return;
    try {
      if (data.kind === 'tickets' || data.kind === 'all') {
        tickets.value = sortTickets(await dbGetTickets());
      }
      if (data.kind === 'settings' || data.kind === 'all') {
        const stored = await dbGetSettings();
        if (stored) settings.value = sanitizeSettings(stored, true);
      }
    } catch (err) {
      console.error('Voltio: no se pudo sincronizar con otra pestaña', err);
    }
  };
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
let initializing = false;

function consumeSharedText(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const parts = [params.get('text'), params.get('url')].filter(
      (v): v is string => typeof v === 'string' && v.trim().length > 0,
    );
    if (!parts.length) return '';
    const url = new URL(window.location.href);
    url.searchParams.delete('text');
    url.searchParams.delete('url');
    url.searchParams.delete('title');
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
    return parts.join('\n').trim();
  } catch {
    return '';
  }
}

export async function initApp(): Promise<void> {
  if (initialized || initializing) return;
  initializing = true;
  storageError.value = null;

  try {
    const [stored, loadedTickets, meta, persisted] = await Promise.all([
      dbGetSettings(),
      dbGetTickets(),
      dbGetBackupMeta(),
      checkPersistedStorage(),
    ]);

    settings.value = stored
      ? sanitizeSettings(stored, true)
      : sanitizeSettings(undefined, false);
    tickets.value = sortTickets(loadedTickets);
    backupMeta.value = meta;
    storagePersisted.value = persisted;
    settingsSaveState.value = 'idle';
  } catch (err) {
    console.error('Voltio: no se pudo abrir IndexedDB', err);
    storageError.value =
      'No pudimos abrir el almacenamiento local del dispositivo. Tus datos guardados no se modificaron.';
    initializing = false;
    return;
  }

  legacyInfo.value = readLegacyInfo(new Set(tickets.value.map((t) => t.id)));
  tab.value = tabFromHash();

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

  const shared = consumeSharedText();
  if (shared) {
    rawText.value = rawText.value.trim() ? `${rawText.value.trimEnd()}\n${shared}` : shared;
    tab.value = 'inicio';
  }
  replaceTabHistory(tab.value);

  welcomeVisible.value = !settings.value.welcomed;
  ready.value = true;
  hydrated = true;
  initialized = true;
  initializing = false;
  startSync();
  void refreshStorageInfo();

  if (shared && !welcomeVisible.value) handleExtractData();
}

export function retryInit(): void {
  initialized = false;
  initializing = false;
  void initApp();
}

/** Vuelca borrador y ajustes pendientes antes de una recarga (p. ej. actualizar la PWA). */
export async function flushBeforeReload(): Promise<void> {
  if (draftTimer !== undefined) {
    window.clearTimeout(draftTimer);
    draftTimer = undefined;
  }
  if (hydrated) saveDraftNow();
  await flushSettings().catch(() => false);
}
