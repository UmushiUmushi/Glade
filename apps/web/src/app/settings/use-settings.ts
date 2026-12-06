// The settings as the app holds them: read from the store once when the app opens, and saved back
// on every change, so each change shows at once and a reload keeps it.

import { useCallback, useEffect, useRef, useState } from "react";
import type { Settings, SettingsStore } from "./settings";

export type ChangeSettings = (patch: Partial<Settings>) => void;

export function useSettings(store: SettingsStore): [Settings, ChangeSettings] {
  const [settings, setSettings] = useState(() => store.load());
  const latest = useRef(settings);
  useEffect(() => {
    latest.current = settings;
  });
  const change = useCallback<ChangeSettings>(
    (patch) => {
      const next = { ...latest.current, ...patch };
      latest.current = next;
      setSettings(next);
      store.save(next);
    },
    [store],
  );
  return [settings, change];
}
