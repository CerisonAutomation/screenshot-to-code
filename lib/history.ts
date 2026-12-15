import { HISTORY_KEY, MAX_HISTORY_ITEMS } from "./constants";
import type { GenerationRecord } from "./types";

const DB_NAME = "screenshot-to-code";
const DB_VERSION = 1;
const STORE_NAME = "generations";

let dbPromise: Promise<IDBDatabase> | null = null;

function hasIndexedDb(): boolean {
  return typeof indexedDB !== "undefined";
}

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  const opening = new Promise<IDBDatabase>((resolve, reject) => {
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (error) {
      reject(error);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("createdAt", "createdAt", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open local history."));
    request.onblocked = () => reject(new Error("Local history is blocked by another tab."));
  }).catch((error: unknown) => {
    dbPromise = null;
    throw error;
  });

  dbPromise = opening;
  return opening;
}

function sortNewest(records: GenerationRecord[]): GenerationRecord[] {
  return [...records].sort((a, b) => b.createdAt - a.createdAt);
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Local history request failed."));
  });
}

async function idbList(): Promise<GenerationRecord[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_NAME, "readonly");
  const all = await requestToPromise(tx.objectStore(STORE_NAME).getAll() as IDBRequest<GenerationRecord[]>);
  return sortNewest(all).slice(0, MAX_HISTORY_ITEMS);
}

async function idbSave(record: GenerationRecord): Promise<GenerationRecord[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_NAME, "readwrite");
  const store = tx.objectStore(STORE_NAME);
  store.put(record);
  const all = await requestToPromise(store.getAll() as IDBRequest<GenerationRecord[]>);
  const sorted = sortNewest(all);
  for (const stale of sorted.slice(MAX_HISTORY_ITEMS)) store.delete(stale.id);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Could not save local history."));
    tx.onabort = () => reject(tx.error ?? new Error("Could not save local history."));
  });
  return sorted.slice(0, MAX_HISTORY_ITEMS);
}

async function idbDelete(id: string): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Could not delete history item."));
  });
}

async function idbClear(): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Could not clear local history."));
  });
}

function lsRead(): GenerationRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return sortNewest(
      parsed.filter(
        (item): item is GenerationRecord =>
          Boolean(item) &&
          typeof item === "object" &&
          typeof (item as GenerationRecord).id === "string" &&
          typeof (item as GenerationRecord).html === "string" &&
          typeof (item as GenerationRecord).createdAt === "number",
      ),
    ).slice(0, MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

function lsWrite(records: GenerationRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(records.slice(0, MAX_HISTORY_ITEMS)));
  } catch {
    // Quota exceeded: retry with only the newest half.
    const trimmed = records.slice(0, Math.max(1, Math.floor(records.length / 2)));
    try {
      window.localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed));
    } catch {
      throw new Error("Browser storage is full. Delete old history and try again.");
    }
  }
}

export async function listGenerations(): Promise<GenerationRecord[]> {
  if (hasIndexedDb()) {
    try {
      return await idbList();
    } catch {
      // Fall back to localStorage below.
    }
  }
  return lsRead();
}

export async function saveGeneration(record: GenerationRecord): Promise<GenerationRecord[]> {
  const clean: GenerationRecord = { ...record };
  if (hasIndexedDb()) {
    try {
      return await idbSave(clean);
    } catch {
      // IndexedDB can be unavailable in private windows; fall through.
    }
  }
  const next = sortNewest([clean, ...lsRead().filter((item) => item.id !== clean.id)]).slice(
    0,
    MAX_HISTORY_ITEMS,
  );
  lsWrite(next);
  return next;
}

export async function deleteGeneration(id: string): Promise<GenerationRecord[]> {
  if (hasIndexedDb()) {
    try {
      await idbDelete(id);
      return await idbList();
    } catch {
      // Fall through to localStorage.
    }
  }
  const next = lsRead().filter((item) => item.id !== id);
  lsWrite(next);
  return next;
}

export async function clearGenerations(): Promise<void> {
  if (hasIndexedDb()) {
    try {
      await idbClear();
    } catch {
      // Fall through to localStorage.
    }
  }
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(HISTORY_KEY);
    } catch {
      // ignore
    }
  }
}

/** Test-only helper: closes the cached DB handle and resets storage state. */
export async function resetHistoryForTests(): Promise<void> {
  if (dbPromise) {
    try {
      const db = await dbPromise;
      db.close();
    } catch {
      // ignore
    }
  }
  dbPromise = null;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(HISTORY_KEY);
    } catch {
      // ignore
    }
  }
}
