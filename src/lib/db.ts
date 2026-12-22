import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { EMPTY_BACKUP_META, type BackupMeta, type Settings, type TicketRecord } from './types';

const DB_NAME = 'voltio-db';
const DB_VERSION = 2;
const META_KEY = 'app';

interface VoltioDB extends DBSchema {
  tickets: {
    key: string;
    value: TicketRecord;
    indexes: { 'by-createdAt': string };
  };
  settings: {
    key: string;
    value: Settings;
  };
  meta: {
    key: string;
    value: BackupMeta;
  };
}

let dbPromise: Promise<IDBPDatabase<VoltioDB>> | null = null;

function getDb(): Promise<IDBPDatabase<VoltioDB>> {
  if (!dbPromise) {
    dbPromise = openDB<VoltioDB>(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion, _newVersion, transaction) {
        if (!db.objectStoreNames.contains('tickets')) {
          const store = db.createObjectStore('tickets', { keyPath: 'id' });
          store.createIndex('by-createdAt', 'createdAt');
        } else if (oldVersion < 2) {
          const store = transaction.objectStore('tickets');
          if (!store.indexNames.contains('by-createdAt')) {
            store.createIndex('by-createdAt', 'createdAt');
          }
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings');
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta');
        }
      },
      blocking() {
        // Otra pestaña necesita actualizar el esquema: cerramos para no bloquearla.
        void dbPromise?.then((db) => db.close());
        dbPromise = null;
      },
      terminated() {
        dbPromise = null;
      },
    }).catch((error) => {
      // No cachear una apertura fallida: permite reintentar sin recargar.
      dbPromise = null;
      throw error;
    });
  }
  return dbPromise;
}

export async function dbGetSettings(): Promise<Settings | undefined> {
  return (await getDb()).get('settings', 'app');
}

export async function dbPutSettings(settings: Settings): Promise<void> {
  await (await getDb()).put('settings', settings, 'app');
}

export async function dbGetTickets(): Promise<TicketRecord[]> {
  return (await getDb()).getAll('tickets');
}

export async function dbPutTicket(ticket: TicketRecord): Promise<void> {
  await (await getDb()).put('tickets', ticket);
}

export async function dbDeleteTicket(id: string): Promise<void> {
  await (await getDb()).delete('tickets', id);
}

export async function dbGetBackupMeta(): Promise<BackupMeta> {
  const stored = await (await getDb()).get('meta', META_KEY);
  return stored ?? { ...EMPTY_BACKUP_META };
}

export async function dbPutBackupMeta(meta: BackupMeta): Promise<void> {
  await (await getDb()).put('meta', meta, META_KEY);
}

/**
 * Reemplaza tickets + ajustes + metadatos en una sola transacción.
 * Si cualquier escritura falla, IndexedDB revierte todo el lote.
 */
export async function dbImportBackup(
  tickets: TicketRecord[],
  settings: Settings,
  meta: BackupMeta,
): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(['tickets', 'settings', 'meta'], 'readwrite');
  const ticketStore = tx.objectStore('tickets');
  // Todas las peticiones se encolan de forma síncrona dentro de la misma transacción.
  void ticketStore.clear();
  for (const ticket of tickets) {
    void ticketStore.put(ticket);
  }
  void tx.objectStore('settings').put(settings, 'app');
  void tx.objectStore('meta').put(meta, META_KEY);
  await tx.done;
}

/** Agrega tickets nuevos sin borrar los existentes (para migración). */
export async function dbAddTickets(tickets: TicketRecord[]): Promise<void> {
  const db = await getDb();
  const tx = db.transaction('tickets', 'readwrite');
  for (const ticket of tickets) {
    void tx.store.put(ticket);
  }
  await tx.done;
}

export async function checkPersistedStorage(): Promise<boolean | null> {
  try {
    if (!navigator.storage?.persisted) return null;
    return await navigator.storage.persisted();
  } catch {
    return null;
  }
}

export async function requestPersistedStorage(): Promise<boolean | null> {
  try {
    if (!navigator.storage?.persist) return null;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return null;
  }
}

export async function getStorageEstimate(): Promise<{ usage: number; quota: number } | null> {
  try {
    if (!navigator.storage?.estimate) return null;
    const estimate = await navigator.storage.estimate();
    return {
      usage: estimate.usage ?? 0,
      quota: estimate.quota ?? 0,
    };
  } catch {
    return null;
  }
}
