'use client';

/**
 * Stores E-Book PDFs strictly inside the browser's app-scoped IndexedDB
 * (NOT in the user's OS Downloads folder / external filesystem).
 */

export interface OfflineEbookMeta {
  id: string;
  title: string;
  author?: string | null;
  coverUrl?: string | null;
  bookCategory?: string | null;
  sizeBytes: number;
  savedAt: string;
}

interface OfflineEbookRecord extends OfflineEbookMeta {
  blob: Blob;
}

const DB_NAME = 'preparena_ebooks_offline';
const DB_VERSION = 1;
const STORE_NAME = 'ebooks';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      return reject(new Error('Offline in-app storage is not supported in this browser.'));
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open offline storage.'));
  });
}

export async function saveEbookOffline(
  meta: Omit<OfflineEbookMeta, 'savedAt' | 'sizeBytes'>,
  blob: Blob,
): Promise<OfflineEbookMeta> {
  const db = await openDb();
  const record: OfflineEbookRecord = {
    ...meta,
    blob,
    sizeBytes: blob.size,
    savedAt: new Date().toISOString(),
  };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to save e-book offline.'));
  });
  db.close();
  const { blob: _omit, ...savedMeta } = record;
  return savedMeta;
}

export async function getEbookOffline(id: string): Promise<OfflineEbookRecord | null> {
  const db = await openDb();
  const rec = await new Promise<OfflineEbookRecord | null>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => resolve((req.result as OfflineEbookRecord) || null);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return rec;
}

export async function listOfflineEbooks(): Promise<OfflineEbookMeta[]> {
  try {
    const db = await openDb();
    const list = await new Promise<OfflineEbookMeta[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const rows = (req.result as OfflineEbookRecord[]) || [];
        resolve(rows.map(({ blob: _omit, ...meta }) => meta));
      };
      req.onerror = () => reject(req.error);
    });
    db.close();
    return list.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  } catch {
    return [];
  }
}

export async function removeEbookOffline(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}
