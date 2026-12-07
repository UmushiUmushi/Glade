// The user's settings: what saved text turns into (anything broken falls back to its default),
// and the stores they are kept in: the browser's localStorage, and memory for tests and stories.

import { describe, expect, it } from "vitest";
import {
  browserSettings,
  DEFAULT_SETTINGS,
  memorySettings,
  parseSettings,
  SETTINGS_KEY,
  type Settings,
} from "../src/app/settings";

/** A localStorage in memory. */
function fakeStorage(start: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(start));
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, value),
  };
}

/** A browser that refuses storage, as some do in private windows. */
const blocked = {
  get localStorage(): Storage {
    throw new Error("storage is blocked");
  },
};

const CHOSEN: Settings = {
  theme: "dark",
  interfaceSize: 130,
  showFps: false,
  showCoords: false,
  reduceMotion: true,
  attachLogs: false,
};

describe("parseSettings", () => {
  it("gives the defaults when nothing was saved", () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(DEFAULT_SETTINGS).toEqual({
      theme: "system",
      interfaceSize: 100,
      showFps: true,
      showCoords: true,
      reduceMotion: false,
      attachLogs: true,
    });
  });

  it("reads back what was saved", () => {
    expect(parseSettings(JSON.stringify(CHOSEN))).toEqual(CHOSEN);
  });

  it("gives the defaults for text that isn't settings", () => {
    for (const text of ["", "{", "null", "7", '"dark"']) {
      expect(parseSettings(text), text).toEqual(DEFAULT_SETTINGS);
    }
  });

  it("falls back one setting at a time", () => {
    const saved = { theme: "pink", interfaceSize: "big", showFps: 0, showCoords: false };
    expect(parseSettings(JSON.stringify(saved))).toEqual({
      ...DEFAULT_SETTINGS,
      showCoords: false,
    });
  });

  it("keeps the interface size on its steps, from 70 to 130", () => {
    const sizeOf = (interfaceSize: number) =>
      parseSettings(JSON.stringify({ interfaceSize })).interfaceSize;
    expect(sizeOf(70)).toBe(70);
    expect(sizeOf(130)).toBe(130);
    expect(sizeOf(20)).toBe(70);
    expect(sizeOf(500)).toBe(130);
    expect(sizeOf(114)).toBe(110);
  });
});

describe("browserSettings", () => {
  it("starts from the defaults", () => {
    expect(browserSettings({ localStorage: fakeStorage() }).load()).toEqual(DEFAULT_SETTINGS);
  });

  it("keeps the choices across a reload: a new store on the same storage reads them back", () => {
    const localStorage = fakeStorage();
    browserSettings({ localStorage }).save(CHOSEN);
    expect(localStorage.getItem(SETTINGS_KEY)).not.toBeNull();
    expect(browserSettings({ localStorage }).load()).toEqual(CHOSEN);
  });

  it("works from the defaults when the browser refuses storage", () => {
    const store = browserSettings(blocked);
    expect(store.load()).toEqual(DEFAULT_SETTINGS);
    expect(() => store.save(CHOSEN)).not.toThrow();
  });
});

describe("memorySettings", () => {
  it("starts from the defaults, or from what it is given, and keeps what is saved", () => {
    expect(memorySettings().load()).toEqual(DEFAULT_SETTINGS);
    const store = memorySettings({ theme: "light" });
    expect(store.load()).toEqual({ ...DEFAULT_SETTINGS, theme: "light" });
    store.save(CHOSEN);
    expect(store.load()).toEqual(CHOSEN);
  });
});
