/** A tiny key-value store for JSON values. Failures never throw: a missing store simply saves nothing. */
export interface KeyValueStore {
  /** False when the browser cannot keep data (for example some private modes). */
  readonly persistent: boolean;
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
  delete(key: string): Promise<void>;
  clear(): Promise<void>;
}

const DB_NAME = "kagaz";
const STORE_NAME = "kv";

/** A store that keeps nothing, for browsers without IndexedDB. */
export function createNoopStore(): KeyValueStore {
  return {
    persistent: false,
    get: async () => undefined,
    set: async () => undefined,
    delete: async () => undefined,
    clear: async () => undefined,
  };
}

/** An in-memory store that behaves like IndexedDB (values are copied). Used in tests. */
export function createMemoryStore(initial: Record<string, unknown> = {}): KeyValueStore {
  const data = new Map<string, string>(
    Object.entries(initial).map(([k, v]) => [k, JSON.stringify(v)]),
  );
  return {
    persistent: true,
    get: async (key) => {
      const raw = data.get(key);
      return raw === undefined ? undefined : JSON.parse(raw);
    },
    set: async (key, value) => {
      data.set(key, JSON.stringify(value));
    },
    delete: async (key) => {
      data.delete(key);
    },
    clear: async () => {
      data.clear();
    },
  };
}

function open(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("The database is blocked"));
  });
}

const browserFactory = (): IDBFactory | null =>
  typeof indexedDB === "undefined" ? null : indexedDB;

export function createIndexedDbStore(factory: IDBFactory | null = browserFactory()): KeyValueStore {
  if (factory === null) return createNoopStore();

  let working = true;
  let opened: Promise<IDBDatabase> | null = null;
  const database = () => (opened ??= open(factory));

  async function run<T>(
    mode: IDBTransactionMode,
    action: (store: IDBObjectStore) => IDBRequest<T>,
  ): Promise<T | undefined> {
    try {
      const db = await database();
      const result = await new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, mode);
        const request = action(tx.objectStore(STORE_NAME));
        tx.oncomplete = () => resolve(request.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
      working = true;
      return result;
    } catch {
      working = false;
      opened = null;
      return undefined;
    }
  }

  return {
    get persistent() {
      return working;
    },
    get: (key) => run("readonly", (s) => s.get(key)),
    set: async (key, value) => {
      await run("readwrite", (s) => s.put(value, key));
    },
    delete: async (key) => {
      await run("readwrite", (s) => s.delete(key));
    },
    clear: async () => {
      await run("readwrite", (s) => s.clear());
    },
  };
}

/** The store the app uses. In browsers without IndexedDB it saves nothing. */
export const defaultStore: KeyValueStore = createIndexedDbStore();
