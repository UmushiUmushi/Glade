// Saving on this device, on a made-up clock: a change shows "Saving…" and is kept 1 second after
// the last one ("Saved"), at most 10 seconds after the first while changes keep coming; a change
// during a write is kept after it; a browser that refuses shows "Not saved", logged once, retried
// quietly by each change and loudly by a click; hiding the page saves at once, and leaving it saves
// and stops watching. Opening a planner opens the map kept on this device, or a new one.

import type { Catalog, Doc } from "@glade/core";
import type { MapSource } from "@glade/edit";
import { err, gladeError, ok, type GladeError, type Result } from "@glade/errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memoryMaps, type MapStore } from "../src/platform/map-store";
import {
  createAutosave,
  openKeptMap,
  SAVE_AT_MOST_MS,
  SAVE_QUIET_MS,
  type MapOpener,
} from "../src/platform/saving";

const KEY = { game: "_fixture", map: "board" };
const map = (name: string) => ({ game: "_fixture", map: "board", name }) as unknown as Doc;

/** The page's copy: a map that changes when the test says, and its listeners. */
function copy(first: Doc | null = map("v0")) {
  let doc = first;
  const listeners = new Set<() => void>();
  return {
    doc: () => doc,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    change(name: string) {
      doc = map(name);
      listeners.forEach((hear) => hear());
    },
    listeners,
  };
}

/** A store whose writes the test can refuse, and see. */
function store(refuse = false) {
  const memory = memoryMaps();
  const writes: string[] = [];
  const s = {
    refuse,
    writes,
    /** What is kept, by "game/map". */
    kept: memory.kept,
    read: memory.read,
    async write(key, text) {
      writes.push(text);
      if (s.refuse) return err(gladeError("GLD-STORE-001", { detail: { step: "write" } }));
      return memory.write(key, text);
    },
  } satisfies MapStore & Record<string, unknown>;
  return s;
}

function setup(opts: { refuse?: boolean } = {}) {
  const page = copy();
  const maps = store(opts.refuse);
  const logged: GladeError[] = [];
  const autosave = createAutosave({
    copy: page,
    file: (doc) => doc.name,
    store: maps,
    key: KEY,
    timers: {
      set: (run, ms) => setTimeout(run, ms),
      clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
      now: () => Date.now(),
    },
  });
  // What the page logs: each failure that is news, once.
  autosave.subscribe(() => {
    const { error } = autosave.saving();
    if (error && error !== logged.at(-1)) logged.push(error);
  });
  autosave.begin();
  const state = () => autosave.saving().state;
  return { page, maps, logged, autosave, state };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("the autosave", () => {
  it("shows Saving… at a change, and keeps the map 1 s after the last one: Saved", async () => {
    const s = setup();
    expect(s.state()).toBe("saved");
    s.page.change("v1");
    expect(s.state()).toBe("saving");
    await vi.advanceTimersByTimeAsync(SAVE_QUIET_MS - 100);
    s.page.change("v2");
    await vi.advanceTimersByTimeAsync(SAVE_QUIET_MS - 1);
    expect(s.maps.writes).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(s.maps.writes).toEqual(["v2"]);
    expect(s.state()).toBe("saved");
    expect(s.maps.kept.get("_fixture/board")).toBe("v2");
    expect(s.logged).toEqual([]);
  });

  it("hears only a new copy: the same map again is no change", async () => {
    const s = setup();
    s.page.listeners.forEach((hear) => hear());
    expect(s.state()).toBe("saved");
    await vi.advanceTimersByTimeAsync(SAVE_AT_MOST_MS);
    expect(s.maps.writes).toEqual([]);
  });

  it("keeps the map at most 10 s after the first change while changes keep coming", async () => {
    const s = setup();
    for (let t = 0; t < SAVE_AT_MOST_MS; t += 500) {
      s.page.change(`v${t}`);
      await vi.advanceTimersByTimeAsync(500);
    }
    expect(s.maps.writes).toEqual([`v${SAVE_AT_MOST_MS - 500}`]);
  });

  it("keeps a change that came during a write once the write is done", async () => {
    const s = setup();
    let finish = (_: Result<null, GladeError>) => {};
    const write = vi.spyOn(s.maps, "write").mockImplementationOnce(
      (_, text) =>
        new Promise((resolve) => {
          s.maps.writes.push(text);
          finish = resolve;
        }),
    );
    s.page.change("v1");
    await vi.advanceTimersByTimeAsync(SAVE_QUIET_MS);
    s.page.change("v2");
    await vi.advanceTimersByTimeAsync(SAVE_QUIET_MS);
    expect(s.maps.writes).toEqual(["v1"]);
    finish(ok(null));
    // v1 is kept, v2 waits: still saving, then v2 is written at once.
    await vi.advanceTimersByTimeAsync(0);
    expect(s.maps.writes).toEqual(["v1", "v2"]);
    expect(s.state()).toBe("saved");
    expect(write).toHaveBeenCalledTimes(2);
  });

  it("shows Not saved when the browser refuses, logged once; each change tries quietly", async () => {
    const s = setup({ refuse: true });
    s.page.change("v1");
    await vi.advanceTimersByTimeAsync(SAVE_QUIET_MS);
    expect(s.autosave.saving()).toMatchObject({ state: "failed", failures: 1 });
    expect(s.logged.map((e) => e.code)).toEqual(["GLD-STORE-001"]);
    // Another change: it stays "Not saved" while it tries again, and that failure is no news.
    s.page.change("v2");
    expect(s.state()).toBe("failed");
    await vi.advanceTimersByTimeAsync(SAVE_QUIET_MS);
    expect(s.maps.writes).toEqual(["v1", "v2"]);
    expect(s.autosave.saving()).toMatchObject({ state: "failed", failures: 1 });
    // A click tries at once and shows "Saving…"; failing again is news.
    s.autosave.retry();
    expect(s.state()).toBe("saving");
    await vi.advanceTimersByTimeAsync(0);
    expect(s.autosave.saving()).toMatchObject({ state: "failed", failures: 2 });
    expect(s.logged).toHaveLength(2);
    // The browser lets it store again: the next click saves the map as it is.
    s.maps.refuse = false;
    s.autosave.retry();
    await vi.advanceTimersByTimeAsync(0);
    expect(s.autosave.saving()).toMatchObject({ state: "saved", failures: 2 });
    expect(s.maps.kept.get("_fixture/board")).toBe("v2");
  });

  it("a click on Saved does nothing", async () => {
    const s = setup();
    s.autosave.retry();
    await vi.advanceTimersByTimeAsync(0);
    expect(s.maps.writes).toEqual([]);
  });

  it("a map it can't write is Not saved, with GLD-CHECK-001", async () => {
    const s = setup();
    const autosave = createAutosave({
      copy: s.page,
      file: () => {
        throw new Error("no");
      },
      store: s.maps,
      key: KEY,
      timers: { set: setTimeout, clear: () => {}, now: Date.now },
    });
    autosave.begin();
    s.page.change("v1");
    await vi.advanceTimersByTimeAsync(SAVE_QUIET_MS);
    expect(autosave.saving()).toMatchObject({ state: "failed", error: { code: "GLD-CHECK-001" } });
  });

  it("saves at once when the page is hidden, and saves and stops when it is left", async () => {
    const s = setup();
    s.autosave.flush();
    expect(s.maps.writes).toEqual([]);
    s.page.change("v1");
    s.autosave.flush();
    await vi.advanceTimersByTimeAsync(0);
    expect(s.maps.writes).toEqual(["v1"]);
    s.page.change("v2");
    s.autosave.end();
    await vi.advanceTimersByTimeAsync(SAVE_AT_MOST_MS);
    expect(s.maps.writes).toEqual(["v1", "v2"]);
    expect(s.page.listeners.size).toBe(0);
    // Begun again (a page shown again), the map as it is now is the kept one.
    s.autosave.begin();
    expect(s.state()).toBe("saved");
    s.page.change("v3");
    await vi.advanceTimersByTimeAsync(SAVE_QUIET_MS);
    expect(s.maps.writes).toEqual(["v1", "v2", "v3"]);
  });

  it("a browser that couldn't read what it keeps shows Not saved; a click keeps the map", async () => {
    const s = setup();
    s.autosave.refused(gladeError("GLD-STORE-001"));
    expect(s.autosave.saving()).toMatchObject({ state: "failed", failures: 1 });
    expect(s.logged.map((e) => e.code)).toEqual(["GLD-STORE-001"]);
    s.autosave.retry();
    await vi.advanceTimersByTimeAsync(0);
    expect(s.maps.writes).toEqual(["v0"]);
    expect(s.state()).toBe("saved");
  });
});

describe("opening a planner's map", () => {
  const CATALOG: Catalog = { entries: [] };
  const open = { key: KEY, name: "Board", catalog: CATALOG };

  /** An editor that loads what it is asked, and a file only when it reads "good". */
  function editor() {
    const asked: MapSource[] = [];
    const opener: MapOpener = {
      async load(source) {
        asked.push(source);
        if (source.kind === "file" && source.text !== "good") {
          return err(gladeError("GLD-FILE-001", { detail: { reason: "not JSON" } }));
        }
        return ok(map(source.kind === "file" ? "kept" : "new"));
      },
    };
    return { opener, asked };
  }

  it("opens the map kept on this device", async () => {
    const e = editor();
    const opened = await openKeptMap(e.opener, memoryMaps({ "_fixture/board": "good" }), open, () =>
      expect.fail("nothing to log"),
    );
    expect(opened).toEqual({ loaded: ok(map("kept")), unread: null });
    expect(e.asked).toEqual([{ kind: "file", ...KEY, text: "good" }]);
  });

  it("opens a new map when none is kept", async () => {
    const e = editor();
    const opened = await openKeptMap(e.opener, memoryMaps(), open, () => {});
    expect(opened).toEqual({ loaded: ok(map("new")), unread: null });
    expect(e.asked).toEqual([{ kind: "new", ...KEY, name: "Board" }]);
  });

  it("opens a new map, and logs why, when the kept one can't be read", async () => {
    const e = editor();
    const logged: GladeError[] = [];
    const opened = await openKeptMap(e.opener, memoryMaps({ "_fixture/board": "{" }), open, (x) =>
      logged.push(x),
    );
    expect(opened?.loaded).toEqual(ok(map("new")));
    expect(logged.map((x) => x.code)).toEqual(["GLD-FILE-001"]);
  });

  it("opens a new map, and says why, when the browser can't read what it keeps", async () => {
    const e = editor();
    const refused = gladeError("GLD-STORE-001");
    const broken: MapStore = { read: async () => err(refused), write: async () => err(refused) };
    const opened = await openKeptMap(e.opener, broken, open, () => {});
    expect(opened).toEqual({ loaded: ok(map("new")), unread: refused });
  });

  it("loads nothing when the page went while the browser was reading", async () => {
    const e = editor();
    expect(
      await openKeptMap(
        e.opener,
        memoryMaps(),
        open,
        () => {},
        () => false,
      ),
    ).toBeNull();
    expect(e.asked).toEqual([]);
  });
});
