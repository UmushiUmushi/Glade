// Saving on this device (docs/server/sharing.md, Drafts and autosave): the planner opens the map
// kept for its game's map, or a new one when none is kept, and every change is kept again by
// itself. The page's copy always equals the worker's map after a change, so the autosave keeps the
// copy: 1 second after the last change (at most 10 seconds after the first one that waits), at
// once when the page is hidden or left, and again on a click on "Not saved". The save status
// reads "Saving…" while a change waits, "Saved" once every change is kept, and "Not saved" when
// the browser refused (GLD-STORE-001); while it does, each change tries again quietly. A failure
// that is news carries its error, for the page to log once.

import type { Catalog, Doc } from "@glade/core";
import type { MapSource } from "@glade/edit";
import { gladeError, type GladeError, type Result } from "@glade/errors";
import type { SaveState } from "@glade/planner";
import type { MapKey, MapStore } from "./map-store";

/** How long the map must stay unchanged before it is kept. */
export const SAVE_QUIET_MS = 1000;
/** The longest a change waits while changes keep coming. */
export const SAVE_AT_MOST_MS = 10_000;

/** Where saving stands. */
export interface Saving {
  state: SaveState;
  /**
   * Counts the failures that are news: a save that failed after one that worked, a retry that
   * failed, or a map that could not be read. A quiet retry that fails again is no news.
   */
  failures: number;
  /** Why the newest failure that was news failed, for the log; null before any. */
  error: GladeError | null;
}

/** The part of the editor bridge that opens a map. */
export interface MapOpener {
  load(source: MapSource, catalog: Catalog): Promise<Result<Doc, GladeError>>;
}

/** The map an opened planner shows, and why nothing kept on this device came with it. */
export interface Opened {
  loaded: Result<Doc, GladeError>;
  /** The browser could not read what it keeps (GLD-STORE-001): nothing can be kept, likely. */
  unread: GladeError | null;
}

/**
 * Opens a game's map in the editor: the one kept on this device, or a new one when none is kept.
 * A kept map that can't be read (GLD-FILE-001) is reported, and a new map opens in its place.
 * Null, with nothing loaded, when the map is no longer `wanted` once the browser has read it (the
 * page went meanwhile).
 */
export async function openKeptMap(
  editor: MapOpener,
  store: MapStore,
  open: { key: MapKey; name: string; catalog: Catalog },
  onError: (error: GladeError) => void,
  wanted: () => boolean = () => true,
): Promise<Opened | null> {
  const { key, name, catalog } = open;
  const kept = await store.read(key);
  if (!wanted()) return null;
  if (kept.ok && kept.value !== null) {
    const loaded = await editor.load({ kind: "file", ...key, text: kept.value }, catalog);
    if (loaded.ok) return { loaded, unread: null };
    onError(loaded.error);
  }
  const loaded = await editor.load({ kind: "new", ...key, name }, catalog);
  return { loaded, unread: kept.ok ? null : kept.error };
}

export interface AutosaveTimers {
  set(run: () => void, ms: number): unknown;
  clear(handle: unknown): void;
  /** Milliseconds that only go forward. */
  now(): number;
}

export interface AutosaveDeps {
  /** The page's copy of the map, and how to hear it change: the editor bridge. */
  copy: { doc(): Doc | null; subscribe(listener: () => void): () => void };
  /** The map as a map file. */
  file(doc: Doc): string;
  store: MapStore;
  key: MapKey;
  timers: AutosaveTimers;
}

export interface Autosave {
  /** Where saving stands: the same object until it changes. */
  saving(): Saving;
  /** Hear where saving stands. Returns how to stop hearing. */
  subscribe(listener: () => void): () => void;
  /** Start watching the copy: the map as it is now is the one kept. */
  begin(): void;
  /** Nothing can be kept, it seems (the kept map couldn't be read): "Not saved" until a save works. */
  refused(error: GladeError): void;
  /** Save now, showing "Saving…": a click on "Not saved". */
  retry(): void;
  /** Save now what waits, if anything does: the page is hidden. */
  flush(): void;
  /** Save what waits and stop watching: the page is left. `begin` starts again. */
  end(): void;
}

const SAVED: Saving = { state: "saved", failures: 0, error: null };

export function createAutosave(deps: AutosaveDeps): Autosave {
  const { timers } = deps;
  let saving = SAVED;
  /** Changes seen, and how many of them are kept. */
  let changes = 0;
  let kept = 0;
  /** The copy last seen, and when the oldest change still waiting came. */
  let last: Doc | null = null;
  let waitingSince: number | null = null;
  let timer: unknown = null;
  let writing = false;
  /** A save was asked for while one was being written: another follows it. */
  let again = false;
  let stopWatching: (() => void) | null = null;
  const listeners = new Set<() => void>();

  function set(next: Partial<Saving>): void {
    if (Object.entries(next).every(([k, v]) => saving[k as keyof Saving] === v)) return;
    saving = { ...saving, ...next };
    listeners.forEach((hear) => hear());
  }

  function cancel(): void {
    if (timer !== null) timers.clear(timer);
    timer = null;
  }

  /** The browser refused: news when it worked before, or when someone asked. */
  function failed(error: GladeError, asked: boolean): void {
    if (saving.state !== "failed" || asked) {
      set({ state: "failed", failures: saving.failures + 1, error });
    } else set({ state: "failed" });
  }

  function save(asked: boolean): void {
    cancel();
    if (writing) {
      again = true;
      return;
    }
    const doc = deps.copy.doc();
    if (!doc || (changes === kept && saving.state !== "failed")) return;
    const at = changes;
    waitingSince = null;
    let text: string;
    try {
      text = deps.file(doc);
    } catch (cause) {
      return failed(
        gladeError("GLD-CHECK-001", { detail: { reason: "unwritable" }, cause }),
        asked,
      );
    }
    writing = true;
    if (asked) set({ state: "saving" });
    void deps.store.write(deps.key, text).then((written) => {
      writing = false;
      if (written.ok) {
        kept = Math.max(kept, at);
        set({ state: changes > kept ? "saving" : "saved" });
      } else {
        failed(written.error, asked);
      }
      if (again) {
        again = false;
        save(false);
      }
    });
  }

  /** The copy changed: keep it once it has stayed the same a moment. */
  function changed(): void {
    changes += 1;
    if (saving.state === "saved") set({ state: "saving" });
    const now = timers.now();
    waitingSince ??= now;
    const wait = Math.min(SAVE_QUIET_MS, waitingSince + SAVE_AT_MOST_MS - now);
    cancel();
    timer = timers.set(() => save(false), Math.max(0, wait));
  }

  function watch(): void {
    const doc = deps.copy.doc();
    if (doc && doc !== last) {
      last = doc;
      changed();
    }
  }

  const flush = () => {
    if (changes > kept) save(false);
  };

  return {
    saving: () => saving,
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    begin() {
      stopWatching?.();
      last = deps.copy.doc();
      changes = kept = 0;
      waitingSince = null;
      set({ state: "saved" });
      stopWatching = deps.copy.subscribe(watch);
    },
    refused: (error) => failed(error, true),
    retry: () => save(true),
    flush,
    end() {
      flush();
      cancel();
      stopWatching?.();
      stopWatching = null;
    },
  };
}
