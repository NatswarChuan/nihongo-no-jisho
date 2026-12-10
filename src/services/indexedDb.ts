import type { HistoryItem } from '../types/dictionary';

const DB_NAME = 'NihongoJishoDB';
const DB_VERSION = 1;

export const STORE_HISTORY = 'history';
export const STORE_SETTINGS = 'settings';
export const STORE_SVG_CACHE = 'kanjiSvgCache';

interface SettingRecord<T = unknown> {
  key: string;
  value: T;
  updatedAt: number;
}

interface SvgCacheRecord {
  code: string;
  svg: string;
  updatedAt: number;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Trình duyệt không hỗ trợ IndexedDB.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_HISTORY)) {
        const historyStore = db.createObjectStore(STORE_HISTORY, { keyPath: 'tu' });
        historyStore.createIndex('savedAt', 'savedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_SVG_CACHE)) {
        db.createObjectStore(STORE_SVG_CACHE, { keyPath: 'code' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('Không thể mở cơ sở dữ liệu IndexedDB.'));
    };
  });

  return dbPromise;
}

function runTransaction<T>(
  storeName: string,
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  return openDatabase().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        const request = executor(store);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      })
  );
}

// --- Settings Store ---

export async function getDbSetting<T>(key: string): Promise<T | undefined> {
  try {
    const record = await runTransaction<SettingRecord<T> | undefined>(STORE_SETTINGS, 'readonly', (store) =>
      store.get(key)
    );
    return record?.value;
  } catch {
    return undefined;
  }
}

export async function setDbSetting<T>(key: string, value: T): Promise<void> {
  await runTransaction(STORE_SETTINGS, 'readwrite', (store) =>
    store.put({ key, value, updatedAt: Date.now() } satisfies SettingRecord<T>)
  );
}

export async function deleteDbSetting(key: string): Promise<void> {
  await runTransaction(STORE_SETTINGS, 'readwrite', (store) => store.delete(key));
}

// --- History Store ---

export async function getAllHistoryFromDb(): Promise<HistoryItem[]> {
  try {
    const items = await runTransaction<HistoryItem[]>(STORE_HISTORY, 'readonly', (store) =>
      store.getAll()
    );
    return [...items].sort((a, b) => (a.savedAt ?? 0) - (b.savedAt ?? 0));
  } catch {
    return [];
  }
}

export async function putHistoryItemToDb(item: HistoryItem): Promise<void> {
  await runTransaction(STORE_HISTORY, 'readwrite', (store) =>
    store.put({
      ...item,
      savedAt: item.savedAt ?? Date.now(),
    })
  );
}

export async function putManyHistoryItemsToDb(items: HistoryItem[]): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_HISTORY, 'readwrite');
    const store = tx.objectStore(STORE_HISTORY);
    for (const item of items) {
      store.put({
        ...item,
        savedAt: item.savedAt ?? Date.now(),
      });
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteHistoryItemFromDb(tu: string): Promise<void> {
  await runTransaction(STORE_HISTORY, 'readwrite', (store) => store.delete(tu));
}

// --- KanjiVG SVG Cache Store ---

export async function getCachedSvgFromDb(code: string): Promise<string | null> {
  try {
    const record = await runTransaction<SvgCacheRecord | undefined>(STORE_SVG_CACHE, 'readonly', (store) =>
      store.get(code)
    );
    return record?.svg ?? null;
  } catch {
    return null;
  }
}

export async function setCachedSvgInDb(code: string, svg: string): Promise<void> {
  try {
    await runTransaction(STORE_SVG_CACHE, 'readwrite', (store) =>
      store.put({ code, svg, updatedAt: Date.now() } satisfies SvgCacheRecord)
    );
  } catch {
    // Non-critical cache failure
  }
}

// --- One-time Migration from Legacy localStorage ---

let migrationPromise: Promise<void> | null = null;

export function migrateLegacyLocalStorageToIndexedDb(): Promise<void> {
  if (migrationPromise) return migrationPromise;

  migrationPromise = (async () => {
    if (typeof window === 'undefined' || !('localStorage' in window)) return;

    const alreadyMigrated = await getDbSetting<boolean>('migratedFromLocalStorage');
    if (alreadyMigrated) return;

    try {
      const legacyHistory = window.localStorage.getItem('lichSuTimKiem');
      if (legacyHistory) {
        const parsed = JSON.parse(legacyHistory);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const now = Date.now();
          const valid = parsed
            .filter(
              (item): item is HistoryItem =>
                Boolean(item && typeof item.tu === 'string' && item.data && typeof item.data.tu_tieng_nhat === 'string')
            )
            .map((item, idx) => ({
              tu: item.tu,
              data: item.data,
              savedAt: typeof item.savedAt === 'number' ? item.savedAt : now + idx,
            }));
          if (valid.length > 0) {
            await putManyHistoryItemsToDb(valid);
          }
        }
        window.localStorage.removeItem('lichSuTimKiem');
      }

      const legacyApiKey = window.localStorage.getItem('apiKey');
      if (legacyApiKey && legacyApiKey.trim()) {
        await setDbSetting('apiKey', legacyApiKey.trim());
        window.localStorage.removeItem('apiKey');
      }

      const legacyModel = window.localStorage.getItem('nihongoJishoModel');
      if (legacyModel) {
        await setDbSetting('model', legacyModel);
        window.localStorage.removeItem('nihongoJishoModel');
      }

      const legacyTheme = window.localStorage.getItem('nihongoJishoTheme');
      if (legacyTheme === 'dark' || legacyTheme === 'light') {
        await setDbSetting('theme', legacyTheme);
        window.localStorage.removeItem('nihongoJishoTheme');
      }

      const legacyDeck = window.localStorage.getItem('tuVungDuocChon');
      if (legacyDeck) {
        const parsed = JSON.parse(legacyDeck);
        if (Array.isArray(parsed)) {
          const terms = parsed
            .map((item) => (typeof item === 'string' ? item : item?.tu))
            .filter((t): t is string => typeof t === 'string' && t.length > 0);
          if (terms.length > 0) {
            await setDbSetting('flashcardDeck', terms);
          }
        }
        window.localStorage.removeItem('tuVungDuocChon');
      }

      await setDbSetting('migratedFromLocalStorage', true);
    } catch {
      // Ignore legacy parse errors
    }
  })();

  return migrationPromise;
}
