'use client';

/**
 * Stores recorded lecture videos strictly inside browser IndexedDB
 * (NOT in the user's OS Downloads folder / external filesystem).
 */

export interface OfflineVideoMeta {
  lectureId: string;
  courseId?: string;
  title: string;
  teacherName?: string | null;
  durationSec?: number;
  sizeBytes: number;
  mimeType: string;
  savedAt: string;
}

interface OfflineVideoRecord extends OfflineVideoMeta {
  blob: Blob;
}

const DB_NAME = 'preparena_videos_offline';
const DB_VERSION = 1;
const STORE_NAME = 'videos';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      return reject(new Error('Offline in-app video storage is not supported in this browser.'));
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'lectureId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open offline video storage.'));
  });
}

export async function saveVideoOffline(
  meta: Omit<OfflineVideoMeta, 'savedAt' | 'sizeBytes' | 'mimeType'>,
  blob: Blob,
): Promise<OfflineVideoMeta> {
  const db = await openDb();
  const record: OfflineVideoRecord = {
    ...meta,
    blob,
    sizeBytes: blob.size,
    mimeType: blob.type || 'video/mp4',
    savedAt: new Date().toISOString(),
  };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to save video offline.'));
  });
  db.close();
  const { blob: _omit, ...savedMeta } = record;
  return savedMeta;
}

export async function getVideoOffline(lectureId: string): Promise<OfflineVideoRecord | null> {
  try {
    const db = await openDb();
    const rec = await new Promise<OfflineVideoRecord | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(lectureId);
      req.onsuccess = () => resolve((req.result as OfflineVideoRecord) || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return rec;
  } catch {
    return null;
  }
}

export async function listOfflineVideos(): Promise<OfflineVideoMeta[]> {
  try {
    const db = await openDb();
    const list = await new Promise<OfflineVideoMeta[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const rows = (req.result as OfflineVideoRecord[]) || [];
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

export async function removeVideoOffline(lectureId: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(lectureId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}
