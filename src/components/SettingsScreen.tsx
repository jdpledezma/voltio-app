import { useEffect, useRef, useState } from 'preact/hooks';
import { buildBackup, parseBackup } from '../lib/backup';
import { localDateKey } from '../lib/dates';
import { downloadText } from '../lib/download';
import type { Material, MaterialUnit } from '../lib/types';
import {
  canInstall,
  importBackupData,
  legacyInfo,
  migrateLegacyData,
  promptInstall,
  replayWelcome,
  settings,
  settingsVisible,
  tickets,
  toast,
  updateSettings,
} from '../state/store';
import {
  IconBack,
  IconCheck,
  IconChevronDown,
  IconChevronRight,
  IconDownload,
  IconEdit,
  IconInstall,
  IconPlus,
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

export function SettingsScreen() {
  const [view, setView] = useState<View>('main');
  const [newFault, setNewFault] = useState('');
  const [pendingImport, setPendingImport] = useState<{ fileName: string; json: string } | null>(
    null,
  );
  const [matDraft, setMatDraft] = useState<MaterialDraft | null>(null);
  const [deleteCode, setDeleteCode] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const s = settings.value;
  const isCatalog = view === 'catalog';

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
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
      settingsVisible.value = false;
    };
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [isCatalog, pendingImport, matDraft, deleteCode]);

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

  function exportBackup() {
    const json = buildBackup(settings.value, tickets.value);
    downloadText(`voltio-respaldo-${localDateKey(new Date())}.json`, json, 'application/json');
    toast('Respaldo exportado.', 'success');
  }

  function onImportFile(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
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
    if (!pendingImport) return;
    const parsed = parseBackup(pendingImport.json);
    if (!parsed) {
      toast('El archivo no es un respaldo válido de Voltio.', 'error', 3400);
      setPendingImport(null);
      return;
    }
    await importBackupData(parsed);
    setPendingImport(null);
    setView('main');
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
    await updateSettings({ catalog: nextCatalog });
    setMatDraft(null);
    toast(matDraft.originalCode ? 'Material actualizado.' : 'Material agregado.', 'success');
  }

  async function removeMaterial(code: string) {
    if (settings.value.catalog.length <= 1) {
      toast('Debe quedar al menos un material en el catálogo.', 'info');
      return;
    }
    await updateSettings({
      catalog: settings.value.catalog.filter((m) => m.code !== code),
    });
    setDeleteCode(null);
    if (matDraft?.originalCode === code) setMatDraft(null);
    toast('Material eliminado.', 'info');
  }

  // ---- Render ----

  return (
    <div class="overlay" role="dialog" aria-modal="true" aria-labelledby="settings-title">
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
                settingsVisible.value = false;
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

          {matDraft && (
            <form
              class="mat-form"
              onSubmit={(e) => {
                e.preventDefault();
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
                    onInput={(e) => setMatDraft({ ...matDraft, code: e.currentTarget.value })}
                  />
                </label>
                <label class="field">
                  <span class="field-label">Unidad</span>
                  <span class="select-wrap">
                    <select
                      class="input select"
                      value={matDraft.unit}
                      onChange={(e) =>
                        setMatDraft({
                          ...matDraft,
                          unit: e.currentTarget.value === 'm' ? 'm' : 'u',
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
                  onInput={(e) => setMatDraft({ ...matDraft, name: e.currentTarget.value })}
                />
              </label>
              <div class="mat-form-actions">
                <button type="button" class="btn btn-outline" onClick={() => setMatDraft(null)}>
                  Cancelar
                </button>
                <button type="submit" class="btn btn-primary">
                  <IconCheck size={18} />
                  Guardar
                </button>
              </div>
            </form>
          )}

          <ul class="group-list cat-list">
            {s.catalog.map((material) => (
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
                <span class="field-label">Nombre</span>
                <input
                  class="input"
                  type="text"
                  placeholder="Ej: Juan Pérez"
                  autocomplete="off"
                  autocapitalize="words"
                  value={s.technician}
                  onInput={(e) => {
                    void updateSettings({ technician: e.currentTarget.value });
                  }}
                />
              </label>
            </div>
            <p class="hint">Se autocompleta en cada ticket nuevo.</p>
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
              onSubmit={(e) => {
                e.preventDefault();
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
                onInput={(e) => setNewFault(e.currentTarget.value)}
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
            <h2 class="settings-heading">Datos y respaldo</h2>

            {legacyInfo.value.tickets > 0 && (
              <div class="legacy-box">
                <p>
                  Se detectaron {legacyInfo.value.tickets} ticket
                  {legacyInfo.value.tickets === 1 ? '' : 's'} de la versión anterior.
                </p>
                <button
                  type="button"
                  class="btn btn-outline btn-block"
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
                  Se reemplazarán los tickets y ajustes actuales con “{pendingImport.fileName}”.
                </p>
                <div class="confirm-actions">
                  <button
                    type="button"
                    class="btn btn-outline btn-sm"
                    onClick={() => setPendingImport(null)}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    class="btn btn-danger btn-sm"
                    onClick={() => {
                      void confirmImport();
                    }}
                  >
                    Importar
                  </button>
                </div>
              </div>
            ) : (
              <div class="settings-actions-row">
                <button type="button" class="btn btn-outline" onClick={exportBackup}>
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
            <p class="hint">Los datos se guardan solo en este dispositivo.</p>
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
            <p class="settings-version">Voltio 1.0.0</p>
          </section>
        </div>
      )}
    </div>
  );
}
