// Where the planner keeps each map on this device (docs/server/sharing.md, Drafts and autosave):
// IndexedDB, one map file per game's map, so a reload opens the map as it was and each game's map
// is kept apart. Until accounts exist this is the only copy. A browser that can't store anything
// (a private window, a full disk) answers GLD-STORE-001, and each call tries again: a retry may
// work where the last one failed. Tests and stories keep maps in memory instead.

import { err, gladeError, ok, type GladeError, type Result } from "@glade/errors";

export const MAP_DB_NAME = "glade-maps";
const STORE = "maps";

/** Which map: a game's map type, by their ids ("petit-planet", "planet"). */
export interface MapKey {
  game: string;
  map: string;
}

/** What a map is kept as: its map file, under "game/map". */
interface MapRecord {
  key: string;
  text: string;
}

export interface MapStore {
  /** The map file kept for a game's map, or null when none is kept. */
  read(key: MapKey): Promise<Result<string | null, GladeError>>;
  /** Keep a game's map file, in place of the one kept before. */
  write(key: MapKey, text: string): Promise<Result<null, GladeError>>;
}

const keyOf = ({ game, map }: MapKey) => `${game}/${map}`;

const storeError = (step: string, cause?: unknown) =>
  gladeError("GLD-STORE-001", { detail: { step }, cause });

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("aborted"));
  });
}

/**
 * The maps in this browser's IndexedDB (`indexedDB`, none in a browser without it). The database
 * opens on the first call and stays open; one that fails to open, or closes, is opened again by
 * the next call.
 */
export function browserMaps(
  indexedDB: IDBFactory | null | undefined,
  name = MAP_DB_NAME,
): MapStore {
  let opening: Promise<IDBDatabase> | null = null;

  function open(): Promise<IDBDatabase> {
    if (!indexedDB) return Promise.reject(new Error("no IndexedDB"));
    opening ??= (async () => {
      const req = indexedDB.open(name, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "key" });
      const db = await request(req);
      // Another tab wants a newer version, or the browser closed it: open again next time.
      db.onversionchange = () => {
        db.close();
        opening = null;
      };
      db.onclose = () => (opening = null);
      return db;
    })();
    opening.catch(() => (opening = null));
    return opening;
  }

  async function run<T>(step: string, act: (db: IDBDatabase) => Promise<T>) {
    try {
      return ok(await act(await open()));
    } catch (cause) {
      return err(storeError(step, cause));
    }
  }

  return {
    read: (key) =>
      run("read", async (db) => {
        const tx = db.transaction(STORE);
        const found = (await request(tx.objectStore(STORE).get(keyOf(key)))) as
          MapRecord | undefined;
        return found?.text ?? null;
      }),
    write: (key, text) =>
      run("write", async (db) => {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).put({ key: keyOf(key), text } satisfies MapRecord);
        await done(tx);
        return null;
      }),
  };
}

/** Maps kept in memory, gone on reload: for tests and stories, and the app when none is given. */
export function memoryMaps(start: Readonly<Record<string, string>> = {}): MapStore & {
  /** What is kept, by "game/map". */
  kept: Map<string, string>;
} {
  const kept = new Map(Object.entries(start));
  return {
    kept,
    read: async (key) => ok(kept.get(keyOf(key)) ?? null),
    async write(key, text) {
      kept.set(keyOf(key), text);
      return ok(null);
    },
  };
}
