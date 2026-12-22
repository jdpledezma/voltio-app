import { useRef, useState } from 'preact/hooks';
import { MAX_BACKUP_BYTES, parseBackup } from '../lib/backup';
import { useDialogFocus, useScrollLock } from '../lib/dialog';
import { fullDateLabel, timeLabel } from '../lib/dates';
import { detectInstallPlatform } from '../lib/install';
import { normalizeText } from '../lib/text';
import type { Material, MaterialUnit } from '../lib/types';
import {
  backupDirty,
  backupMeta,
  canInstall,
  dismissOverlay,
  enablePersistentStorage,
  exportBackup,
  exportPreImportBackup,
  flushSettings,
  importBackupData,
  legacyInfo,
  migrateLegacyData,
  promptInstall,
  refreshStorageInfo,
  replayWelcome,
  retrySettingsSave,
  settings,
  settingsSaveState,
  storageInfo,
  storagePersisted,
  tickets,
  toast,
  updateSettings,
} from '../state/store';
import {
  IconAlert,
  IconBack,
  IconCheck,
  IconChevronDown,
  IconChevronRight,
  IconDownload,
  IconEdit,
  IconInstall,
  IconPlus,
  IconShield,
  IconTrash,
  IconUpload,
  IconX,
} from './Icons';

type View = 'main' | 'catalog';

interface MaterialDraft {
  originalCode: string | null;
  code: string;
  name: string;
  unit: MaterialUnit;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function SettingsScreen() {
  const [view, setView] = useState<View>('main');
  const [newFault, setNewFault] = useState('');
  const [pendingImport, setPendingImport] = useState<{ fileName: string; json: string } | null>(
    null,
  );
  const [importing, setImporting] = useState(false);
  const [matDraft, setMatDraft] = useState<MaterialDraft | null>(null);
  const [deleteCode, setDeleteCode] = useState<string | null>(null);
  const [catalogQuery, setCatalogQuery] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  const s = settings.value;
  const isCatalog = view === 'catalog';
  const installPlatform = detectInstallPlatform();

  useScrollLock();
  useDialogFocus(overlayRef, {
    onEscape: () => {
      if (pendingImport) {
        setPendingImport(null);
        return;
      }
      if (matDraft) {
        setMatDraft(null);
        return;
      }
      if (deleteCode) {
        setDeleteCode(null);
        return;
      }
      if (isCatalog) {
        setView('main');
        return;
      }
      dismissOverlay('settings');
    },
  });

  // ---- Ajustes principales ----

  async function addFault() {
    const value = newFault.trim();
    if (!value) return;
    if (s.faultTypes.some((f) => f.toLowerCase() === value.toLowerCase())) {
      toast('Esa falla ya está en la lista.', 'info');
      return;
    }
    await updateSettings({ faultTypes: [...s.faultTypes, value] });
    setNewFault('');
  }

  function onImportFile(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > MAX_BACKUP_BYTES) {
      toast('El archivo es demasiado grande para ser un respaldo.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setPendingImport({ fileName: file.name, json: String(reader.result ?? '') });
    };
    reader.onerror = () => toast('No se pudo leer el archivo.', 'error');
    reader.readAsText(file);
  }

  async function confirmImport() {
    if (!pendingImport || importing) return;
    const parsed = parseBackup(pendingImport.json);
    if (!parsed) {
      toast('El archivo no es un respaldo válido o compatible de Voltio.', 'error', 3800);
      setPendingImport(null);
      return;
    }
    const hadLocalData = tickets.value.length > 0 || Boolean(settings.value.technician);
    // Red de seguridad síncrona dentro del gesto del usuario: se descarga antes de reemplazar.
    if (hadLocalData && !exportPreImportBackup()) {
      toast(
        'No se pudo descargar la copia de seguridad previa. La importación se canceló para proteger tus datos.',
        'error',
        4800,
      );
      setPendingImport(null);
      return;
    }
    setImporting(true);
    const ok = await importBackupData(parsed);
    setImporting(false);
    if (ok) {
      setPendingImport(null);
      setView('main');
      void refreshStorageInfo();
    }
  }

  // ---- Catálogo ----

  function newMaterial() {
    setMatDraft({ originalCode: null, code: '', name: '', unit: 'u' });
    setDeleteCode(null);
  }

  function editMaterial(material: Material) {
    setMatDraft({
      originalCode: material.code,
      code: material.code,
      name: material.name,
      unit: material.unit,
    });
    setDeleteCode(null);
  }

  async function saveMaterial() {
    if (!matDraft) return;
    const code = matDraft.code.trim().toUpperCase();
    const name = matDraft.name.trim();
    if (!code || !name) {
      toast('Completa el código y el nombre del material.', 'error');
      return;
    }
    const catalog = settings.value.catalog;
    const original = matDraft.originalCode?.toLowerCase() ?? null;
    const duplicate = catalog.some(
      (m) => m.code.toLowerCase() === code.toLowerCase() && m.code.toLowerCase() !== original,
    );
    if (duplicate) {
      toast('Ya existe un material con ese código.', 'error');
      return;
    }
    const next: Material = { code, name, unit: matDraft.unit };
    const nextCatalog = matDraft.originalCode
      ? catalog.map((m) => (m.code === matDraft.originalCode ? next : m))
      : [...catalog, next];
    const ok = await updateSettings({ catalog: nextCatalog });
    if (!ok) return;
    setMatDraft(null);
    toast(matDraft.originalCode ? 'Material actualizado.' : 'Material agregado.', 'success');
  }

  async function removeMaterial(code: string) {
    if (settings.value.catalog.length <= 1) {
      toast('Debe quedar al menos un material en el catálogo.', 'info');
      return;
    }
    const ok = await updateSettings({
      catalog: settings.value.catalog.filter((m) => m.code !== code),
    });
    if (!ok) return;
    setDeleteCode(null);
    if (matDraft?.originalCode === code) setMatDraft(null);
    toast('Material eliminado.', 'info');
  }

  // ---- Estado de respaldo ----

  const hasTickets = tickets.value.length > 0;
  const dirty = backupDirty.value;
  const meta = backupMeta.value;
  const backupTone = !hasTickets ? 'neutral' : dirty ? 'warn' : 'ok';
  const backupTitle = !hasTickets
    ? 'Aún no hay tickets que respaldar'
    : dirty
      ? 'Tienes cambios sin respaldar'
      : 'Respaldo al día';
  const lastBackupText = meta.lastBackupAt
    ? `${fullDateLabel(meta.lastBackupAt)} · ${timeLabel(meta.lastBackupAt)}`
    : 'Nunca';
  const persisted = storagePersisted.value;
  const estimate = storageInfo.value;
  const saveState = settingsSaveState.value;
  const normalizedCatalogQuery = normalizeText(catalogQuery);
  const visibleCatalog = normalizedCatalogQuery
    ? s.catalog.filter(
        (m) =>
          normalizeText(m.name).includes(normalizedCatalogQuery) ||
          normalizeText(m.code).includes(normalizedCatalogQuery),
      )
    : s.catalog;

  // ---- Render ----

  return (
    <div
      class="overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      ref={overlayRef}
    >
      <header class="overlay-head">
        <div class="overlay-bar">
          <button
            type="button"
            class="icon-btn"
            aria-label={isCatalog ? 'Volver a ajustes' : 'Cerrar ajustes'}
            onClick={() => {
              if (isCatalog) {
                setView('main');
                setMatDraft(null);
                setDeleteCode(null);
              } else {
                dismissOverlay('settings');
              }
            }}
          >
            <IconBack />
          </button>
          <h1 class="overlay-title" id="settings-title">
            {isCatalog ? 'Catálogo de materiales' : 'Ajustes'}
          </h1>
        </div>
      </header>

      {isCatalog ? (
        <div class="overlay-body">
          <div class="list-head">
            <span class="list-title">
              {s.catalog.length} material{s.catalog.length === 1 ? '' : 'es'}
            </span>
            <button type="button" class="btn btn-outline btn-sm" onClick={newMaterial}>
              <IconPlus size={16} />
              Nuevo material
            </button>
          </div>

          <div class="search-field search-field-flat">
            <input
              class="search-input"
              type="search"
              placeholder="Buscar en el catálogo..."
              aria-label="Buscar en el catálogo"
              value={catalogQuery}
              onInput={(event) => setCatalogQuery(event.currentTarget.value)}
            />
          </div>

          {matDraft && (
            <form
              class="mat-form"
              onSubmit={(event) => {
                event.preventDefault();
                void saveMaterial();
              }}
            >
              <h3 class="mat-form-title">
                {matDraft.originalCode ? 'Editar material' : 'Nuevo material'}
              </h3>
              <div class="grid-2">
                <label class="field">
                  <span class="field-label">Código</span>
                  <input
                    class="input"
                    type="text"
                    placeholder="Ej: CMA-UPC-095"
                    autocomplete="off"
                    autocapitalize="characters"
                    value={matDraft.code}
                    onInput={(event) => setMatDraft({ ...matDraft, code: event.currentTarget.value })}
                  />
                </label>
                <label class="field">
                  <span class="field-label">Unidad</span>
                  <span class="select-wrap">
                    <select
                      class="input select"
                      value={matDraft.unit}
                      onChange={(event) =>
                        setMatDraft({
                          ...matDraft,
                          unit: event.currentTarget.value === 'm' ? 'm' : 'u',
                        })
                      }
                    >
                      <option value="u">Unidad (u)</option>
                      <option value="m">Metros (m)</option>
                    </select>
                    <IconChevronDown size={18} />
                  </span>
                </label>
              </div>
              <label class="field">
                <span class="field-label">Nombre</span>
                <input
                  class="input"
                  type="text"
                  placeholder="Ej: CONECTOR MECANICO UPC"
                  autocomplete="off"
                  autocapitalize="characters"
                  value={matDraft.name}
                  onInput={(event) => setMatDraft({ ...matDraft, name: event.currentTarget.value })}
                />
              </label>
              <div class="mat-form-actions">
                <button type="button" class="btn btn-outline" onClick={() => setMatDraft(null)}>
                  Cancelar
                </button>
                <button type="submit" class="btn btn-action">
                  <IconCheck size={18} />
                  Guardar
                </button>
              </div>
            </form>
          )}

          <ul class="group-list cat-list">
            {visibleCatalog.length === 0 && (
              <li class="cat-empty">Sin materiales que coincidan con “{catalogQuery.trim()}”.</li>
            )}
            {visibleCatalog.map((material) => (
              <li key={material.code} class="chip-row cat-row">
                {deleteCode === material.code ? (
                  <>
                    <span class="cat-confirm-text">
                      ¿Eliminar <strong>{material.name}</strong>?
                    </span>
                    <div class="cat-confirm">
                      <button
                        type="button"
                        class="btn btn-outline btn-sm"
                        onClick={() => setDeleteCode(null)}
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        class="btn btn-danger btn-sm"
                        onClick={() => {
                          void removeMaterial(material.code);
                        }}
                      >
                        Eliminar
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <span class="cat-info">
                      <span class="cat-name">{material.name}</span>
                      <span class="cat-meta">
                        {material.code} · {material.unit === 'm' ? 'metros' : 'unidad'}
                      </span>
                    </span>
                    <button
                      type="button"
                      class="mini-btn"
                      aria-label={`Editar ${material.name}`}
                      onClick={() => editMaterial(material)}
                    >
                      <IconEdit size={17} />
                    </button>
                    <button
                      type="button"
                      class="mini-btn danger"
                      aria-label={`Eliminar ${material.name}`}
                      onClick={() => setDeleteCode(material.code)}
                    >
                      <IconTrash size={17} />
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
          <p class="hint">
            Los cambios al catálogo no modifican los tickets ya guardados.
          </p>
        </div>
      ) : (
        <div class="overlay-body">
          <section class="settings-group">
            <h2 class="settings-heading">Técnico</h2>
            <div class="settings-panel">
              <label class="field">
                <span class="field-label">Técnico 1</span>
                <input
                  class="input"
                  type="text"
                  placeholder="Ej: Juan Pérez"
                  autocomplete="off"
                  autocapitalize="words"
                  maxLength={120}
                  value={s.technician}
                  onInput={(event) => {
                    void updateSettings({ technician: event.currentTarget.value }, { immediate: false });
                  }}
                  onBlur={() => {
                    void flushSettings();
                  }}
                />
              </label>
              <label class="field">
                <span class="field-label">Técnico 2 (opcional)</span>
                <input
                  class="input"
                  type="text"
                  placeholder="Ej: Carlos Martínez"
                  autocomplete="off"
                  autocapitalize="words"
                  maxLength={120}
                  value={s.technician2}
                  onInput={(event) => {
                    void updateSettings({ technician2: event.currentTarget.value }, { immediate: false });
                  }}
                  onBlur={() => {
                    void flushSettings();
                  }}
                />
              </label>
              <div class={`save-state save-state-${saveState}`} role="status" aria-live="polite">
                {saveState === 'saving' && 'Guardando…'}
                {saveState === 'saved' && (
                  <>
                    <IconCheck size={15} /> Guardado en este dispositivo
                  </>
                )}
                {saveState === 'error' && (
                  <>
                    <IconAlert size={15} /> No se pudo guardar.
                    <button
                      type="button"
                      class="link-btn"
                      onClick={() => {
                        void retrySettingsSave();
                      }}
                    >
                      Reintentar
                    </button>
                  </>
                )}
                {saveState === 'idle' && 'Se autocompleta en cada ticket nuevo.'}
              </div>
            </div>
          </section>

          <section class="settings-group">
            <h2 class="settings-heading">Datos y respaldo</h2>

            <div class={`backup-card backup-card-${backupTone}`}>
              <div class="backup-status">
                <span class="backup-icon" aria-hidden="true">
                  {backupTone === 'warn' ? <IconAlert size={20} /> : <IconShield size={20} />}
                </span>
                <div>
                  <strong>{backupTitle}</strong>
                  <span>
                    Último respaldo: {lastBackupText} · {tickets.value.length} ticket
                    {tickets.value.length === 1 ? '' : 's'}
                  </span>
                </div>
              </div>
              <div class="backup-storage">
                <span>
                  {persisted === true
                    ? 'Almacenamiento protegido contra limpieza automática.'
                    : persisted === false
                      ? 'El navegador podría borrar estos datos si necesita espacio.'
                      : 'No se pudo verificar la protección del almacenamiento.'}
                  {estimate && estimate.usage > 0 ? ` Usas ${formatBytes(estimate.usage)}.` : ''}
                </span>
                {persisted !== true && (
                  <button
                    type="button"
                    class="link-btn"
                    onClick={() => {
                      void enablePersistentStorage();
                    }}
                  >
                    Proteger almacenamiento
                  </button>
                )}
              </div>
            </div>

            {legacyInfo.value.tickets > 0 && (
              <div class="legacy-box">
                <p>
                  Se detectaron {legacyInfo.value.tickets} ticket
                  {legacyInfo.value.tickets === 1 ? '' : 's'} de la versión anterior.
                </p>
                <button
                  type="button"
                  class="btn btn-outline btn-block btn-sm"
                  onClick={() => {
                    void migrateLegacyData();
                  }}
                >
                  Migrar datos anteriores
                </button>
              </div>
            )}

            {pendingImport ? (
              <div class="confirm-box" role="alertdialog" aria-label="Confirmar importación">
                <p>
                  Se reemplazarán los tickets y ajustes actuales con “{pendingImport.fileName}”. Antes
                  se descargará una copia de seguridad de tus datos actuales.
                </p>
                <div class="confirm-actions">
                  <button
                    type="button"
                    class="btn btn-outline btn-sm"
                    disabled={importing}
                    onClick={() => setPendingImport(null)}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    class="btn btn-danger btn-sm"
                    disabled={importing}
                    onClick={() => {
                      void confirmImport();
                    }}
                  >
                    {importing ? 'Importando…' : 'Reemplazar datos'}
                  </button>
                </div>
              </div>
            ) : (
              <div class="settings-actions-row">
                <button
                  type="button"
                  class={`btn ${dirty || !hasTickets ? 'btn-action' : 'btn-outline'}`}
                  onClick={() => {
                    exportBackup();
                  }}
                >
                  <IconDownload size={18} />
                  Exportar
                </button>
                <button
                  type="button"
                  class="btn btn-outline"
                  onClick={() => fileRef.current?.click()}
                >
                  <IconUpload size={18} />
                  Importar
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json"
                  class="sr-only"
                  tabIndex={-1}
                  aria-hidden="true"
                  onChange={onImportFile}
                />
              </div>
            )}
            <p class="hint">
              Los datos se guardan solo en este dispositivo. Al importar, se descarga primero una
              copia de seguridad de tus datos actuales y luego se reemplazan tickets y ajustes.
            </p>
          </section>

          <section class="settings-group">
            <h2 class="settings-heading">Tipos de falla</h2>
            {s.faultTypes.length > 0 && (
              <ul class="group-list">
                {s.faultTypes.map((fault) => (
                  <li key={fault} class="chip-row">
                    <span>{fault}</span>
                    <button
                      type="button"
                      class="mini-btn danger"
                      aria-label={`Quitar ${fault}`}
                      onClick={() => {
                        void updateSettings({
                          faultTypes: s.faultTypes.filter((f) => f !== fault),
                        });
                      }}
                    >
                      <IconX size={16} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <form
              class="inline-form"
              onSubmit={(event) => {
                event.preventDefault();
                void addFault();
              }}
            >
              <input
                class="input"
                type="text"
                placeholder="Nueva falla"
                aria-label="Nueva falla"
                autocomplete="off"
                autocapitalize="characters"
                value={newFault}
                onInput={(event) => setNewFault(event.currentTarget.value)}
              />
              <button type="submit" class="btn btn-outline">
                <IconPlus size={18} />
                Agregar
              </button>
            </form>
          </section>

          <section class="settings-group">
            <h2 class="settings-heading">Catálogo</h2>
            <div class="group-list">
              <button
                type="button"
                class="settings-nav-row"
                onClick={() => setView('catalog')}
              >
                <span>Catálogo de materiales</span>
                <span class="settings-nav-meta">
                  {s.catalog.length}
                  <IconChevronRight size={18} />
                </span>
              </button>
            </div>
          </section>

          <section class="settings-group">
            <h2 class="settings-heading">Aplicación</h2>
            <div class="group-list">
              {canInstall.value && (
                <button
                  type="button"
                  class="settings-nav-row"
                  onClick={() => {
                    void promptInstall();
                  }}
                >
                  <span>Instalar aplicación</span>
                  <IconInstall size={18} />
                </button>
              )}
              <button type="button" class="settings-nav-row" onClick={replayWelcome}>
                <span>Ver bienvenida</span>
                <IconChevronRight size={18} />
              </button>
            </div>
            {installPlatform === 'ios' && !canInstall.value && (
              <p class="hint">
                Para instalar en iPhone o iPad: toca Compartir en Safari y elige «Añadir a pantalla
                de inicio».
              </p>
            )}
            <p class="settings-version">Voltio {__APP_VERSION__}</p>
          </section>
        </div>
      )}
    </div>
  );
}
