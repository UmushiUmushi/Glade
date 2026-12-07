// The user's settings (docs/planner/screen.md, Settings window): what the Appearance tab changes,
// whether a report carries the log (Debugging), and where the choices are kept so a reload brings
// them back. They live in this browser only
// (localStorage). The store is passed in, so tests and stories run with one in memory.

/** Light, dark, or whatever the system asks for. */
export type ThemeSetting = "light" | "dark" | "system";

export interface Settings {
  theme: ThemeSetting;
  /** Interface size in percent of the normal size: 70 to 130, in steps of 10. */
  interfaceSize: number;
  showFps: boolean;
  showCoords: boolean;
  /** Turn off moving extras, on top of the system's own setting. */
  reduceMotion: boolean;
  /** Send this browser's log with an issue report (Settings → Debugging). */
  attachLogs: boolean;
}

export const INTERFACE_SIZE_MIN = 70;
export const INTERFACE_SIZE_MAX = 130;
export const INTERFACE_SIZE_STEP = 10;

export const DEFAULT_SETTINGS: Settings = {
  theme: "system",
  interfaceSize: 100,
  showFps: true,
  showCoords: true,
  reduceMotion: false,
  attachLogs: true,
};

/** The key the settings are saved under in localStorage. */
export const SETTINGS_KEY = "glade.settings";

const THEMES: readonly ThemeSetting[] = ["light", "dark", "system"];

/** A size on the slider's steps, inside its ends. */
function sizeOf(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return DEFAULT_SETTINGS.interfaceSize;
  const stepped = Math.round(value / INTERFACE_SIZE_STEP) * INTERFACE_SIZE_STEP;
  return Math.min(INTERFACE_SIZE_MAX, Math.max(INTERFACE_SIZE_MIN, stepped));
}

const flagOf = (value: unknown, fallback: boolean) =>
  typeof value === "boolean" ? value : fallback;

/** Saved text as JSON; null when there is none or it is broken. */
function readJson(text: string | null): unknown {
  if (text === null) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * The settings in saved text. Anything missing, broken or out of range falls back to its default,
 * one setting at a time, so an old or damaged save never stops Glade from opening.
 */
export function parseSettings(text: string | null): Settings {
  const saved = readJson(text);
  if (typeof saved !== "object" || saved === null) return DEFAULT_SETTINGS;
  const s = saved as Record<string, unknown>;
  return {
    theme: THEMES.find((t) => t === s.theme) ?? DEFAULT_SETTINGS.theme,
    interfaceSize: sizeOf(s.interfaceSize),
    showFps: flagOf(s.showFps, DEFAULT_SETTINGS.showFps),
    showCoords: flagOf(s.showCoords, DEFAULT_SETTINGS.showCoords),
    reduceMotion: flagOf(s.reduceMotion, DEFAULT_SETTINGS.reduceMotion),
    attachLogs: flagOf(s.attachLogs, DEFAULT_SETTINGS.attachLogs),
  };
}

/** Where the settings are kept between visits. */
export interface SettingsStore {
  load(): Settings;
  save(settings: Settings): void;
}

/**
 * The browser's localStorage. A browser may refuse it (private windows, blocked site data): then
 * the settings start from the defaults and last until the page closes.
 */
export function browserSettings(w: { readonly localStorage: Storage }): SettingsStore {
  return {
    load() {
      try {
        return parseSettings(w.localStorage.getItem(SETTINGS_KEY));
      } catch {
        return DEFAULT_SETTINGS;
      }
    },
    save(settings) {
      try {
        w.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      } catch {
        // The browser refused: the choice still holds for this visit.
      }
    },
  };
}

/** Settings kept in memory, for tests and stories. */
export function memorySettings(start: Partial<Settings> = {}): SettingsStore {
  let now: Settings = { ...DEFAULT_SETTINGS, ...start };
  return {
    load: () => now,
    save(settings) {
      now = settings;
    },
  };
}
