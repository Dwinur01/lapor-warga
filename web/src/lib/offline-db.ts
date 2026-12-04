const DB_NAME = 'laporwarga-offline';
const STORE_NAME = 'drafts';
const WIZARD_STORE_NAME = 'wizard_photos';
const DB_VERSION = 2;

export interface OfflineDraft {
  id: string;
  title: string;
  description: string;
  latitude: number;
  longitude: number;
  address: string;
  categoryId?: number;
  urgency?: 'RENDAH' | 'SEDANG' | 'TINGGI' | 'KRITIS';
  isAnonymous: boolean;
  photos: Blob[];
  createdAt: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(WIZARD_STORE_NAME)) {
        db.createObjectStore(WIZARD_STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveOfflineDraft(draft: OfflineDraft): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(draft);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function listOfflineDrafts(): Promise<OfflineDraft[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => resolve(req.result as OfflineDraft[]);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteOfflineDraft(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveWizardPhotos(files: File[]): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(WIZARD_STORE_NAME, 'readwrite');
    tx.objectStore(WIZARD_STORE_NAME).put({ id: 'current', files });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadWizardPhotos(): Promise<File[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(WIZARD_STORE_NAME, 'readonly');
    const req = tx.objectStore(WIZARD_STORE_NAME).get('current');
    req.onsuccess = () => {
      const record = req.result as { id: string; files?: File[] } | undefined;
      resolve(record?.files ?? []);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function clearWizardPhotos(): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(WIZARD_STORE_NAME, 'readwrite');
    tx.objectStore(WIZARD_STORE_NAME).delete('current');
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
