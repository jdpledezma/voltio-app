import { openDB, type IDBPDatabase, type DBSchema } from 'idb';
import type { Settings, TicketRecord } from './types';

const DB_NAME = 'voltio-db';
const DB_VERSION = 1;

interface VoltioDB extends DBSchema {
  tickets: {
    key: string;
    value: TicketRecord;
  };
  settings: {
    key: string;
    value: Settings;
  };
}

let dbPromise: Promise<IDBPDatabase<VoltioDB>> | null = null;

function getDb(): Promise<IDBPDatabase<VoltioDB>> {
  if (!dbPromise) {
    dbPromise = openDB<VoltioDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('tickets')) {
          db.createObjectStore('tickets', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings');
        }
      },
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

/** Reemplaza todos los tickets (para importar un respaldo). */
export async function dbReplaceTickets(tickets: TicketRecord[]): Promise<void> {
  const db = await getDb();
  const tx = db.transaction('tickets', 'readwrite');
  await tx.store.clear();
  for (const ticket of tickets) {
    await tx.store.put(ticket);
  }
  await tx.done;
}

/** Agrega tickets nuevos sin borrar los existentes (para migración). */
export async function dbAddTickets(tickets: TicketRecord[]): Promise<void> {
  const db = await getDb();
  const tx = db.transaction('tickets', 'readwrite');
  for (const ticket of tickets) {
    await tx.store.put(ticket);
  }
  await tx.done;
}
