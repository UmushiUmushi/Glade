// The maps kept on this device, in an in-memory IndexedDB: one map file per game's map, kept apart
// and read back by a store opened afresh (a reload); a browser with no IndexedDB, one that can't
// open it and one that refuses a write (a full disk) answer GLD-STORE-001, and the next call tries
// again.

import { IDBFactory, IDBObjectStore } from "fake-indexeddb";
import { afterEach, describe, expect, it, vi } from "vitest";
import { browserMaps, memoryMaps } from "../src/platform/map-store";

const ISLAND = { game: "petit-planet", map: "planet" };
const BOARD = { game: "_fixture", map: "board" };

afterEach(() => vi.restoreAllMocks());

describe("maps kept in IndexedDB", () => {
  it("keeps one map file per game's map, apart, and a store opened afresh reads them", async () => {
    const indexedDB = new IDBFactory();
    const maps = browserMaps(indexedDB);
    expect(await maps.read(ISLAND)).toEqual({ ok: true, value: null });
    expect(await maps.write(ISLAND, "island 1")).toEqual({ ok: true, value: null });
    expect(await maps.write(BOARD, "board 1")).toEqual({ ok: true, value: null });
    expect(await maps.write(ISLAND, "island 2")).toEqual({ ok: true, value: null });
    // A reload: a new store over the same browser storage.
    const reloaded = browserMaps(indexedDB);
    expect(await reloaded.read(ISLAND)).toEqual({ ok: true, value: "island 2" });
    expect(await reloaded.read(BOARD)).toEqual({ ok: true, value: "board 1" });
    expect(await reloaded.read({ game: "_fixture", map: "sheet" })).toEqual({
      ok: true,
      value: null,
    });
  });

  it("answers GLD-STORE-001 in a browser without IndexedDB", async () => {
    const maps = browserMaps(undefined);
    expect(await maps.read(ISLAND)).toMatchObject({
      ok: false,
      error: { code: "GLD-STORE-001", detail: { step: "read" } },
    });
    expect(await maps.write(ISLAND, "x")).toMatchObject({
      ok: false,
      error: { code: "GLD-STORE-001", detail: { step: "write" } },
    });
  });

  it("tries to open it again after it couldn't: a private window that opens later", async () => {
    const indexedDB = new IDBFactory();
    const open = vi.spyOn(indexedDB, "open").mockImplementationOnce(() => {
      throw new DOMException("not here", "InvalidStateError");
    });
    const maps = browserMaps(indexedDB);
    expect(await maps.write(ISLAND, "x")).toMatchObject({ error: { code: "GLD-STORE-001" } });
    expect(await maps.write(ISLAND, "y")).toEqual({ ok: true, value: null });
    expect(await maps.read(ISLAND)).toEqual({ ok: true, value: "y" });
    expect(open).toHaveBeenCalledTimes(2);
  });

  it("answers GLD-STORE-001 when the browser refuses a write: a full disk", async () => {
    const maps = browserMaps(new IDBFactory());
    await maps.write(ISLAND, "kept");
    vi.spyOn(IDBObjectStore.prototype, "put").mockImplementationOnce(() => {
      throw new DOMException("the disk is full", "QuotaExceededError");
    });
    const refused = await maps.write(ISLAND, "lost");
    expect(refused).toMatchObject({ ok: false, error: { code: "GLD-STORE-001" } });
    expect(!refused.ok && (refused.error.cause as DOMException).name).toBe("QuotaExceededError");
    // What was kept before stays, and the next write works.
    expect(await maps.read(ISLAND)).toEqual({ ok: true, value: "kept" });
    expect(await maps.write(ISLAND, "next")).toEqual({ ok: true, value: null });
  });

  it("opens again when the browser closed the database", async () => {
    const indexedDB = new IDBFactory();
    const open = vi.spyOn(indexedDB, "open");
    const maps = browserMaps(indexedDB);
    await maps.write(ISLAND, "one");
    const db = (open.mock.results[0].value as IDBOpenDBRequest).result;
    db.onclose?.call(db, new Event("close"));
    expect(await maps.read(ISLAND)).toEqual({ ok: true, value: "one" });
    expect(open).toHaveBeenCalledTimes(2);
  });
});

describe("maps kept in memory", () => {
  it("keep a map file per game's map, from what they start with", async () => {
    const maps = memoryMaps({ "_fixture/board": "board" });
    expect(await maps.read(BOARD)).toEqual({ ok: true, value: "board" });
    expect(await maps.read(ISLAND)).toEqual({ ok: true, value: null });
    await maps.write(ISLAND, "island");
    expect(maps.kept.get("petit-planet/planet")).toBe("island");
  });
});
