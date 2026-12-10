// The planner's map, as the page holds it: a read-only copy. The real map lives in the editor
// worker (docs/edit/README.md, The editor worker); the page opens a bridge to it, asks it to open
// the map kept on this device for the planner's game and map (a new one when none is kept), and
// draws whatever copy the bridge holds, which is a new object after every change. Every change is
// kept on this device by itself (platform/saving.ts): the page saves its copy, and says where
// saving stands for the save status. Hiding the page saves what waits; leaving it saves what waits
// and closes the bridge, and its worker with it.

import type { Doc } from "@glade/core";
import type { GladeError } from "@glade/errors";
import { writeMapFile } from "@glade/formats";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { EditorBridge, OpenEditor } from "../../platform/editor-bridge";
import type { MapStore } from "../../platform/map-store";
import { createAutosave, openKeptMap, type Saving } from "../../platform/saving";
import type { GamePlanner } from "../games";

export interface MapCopy {
  /** The copy to draw; null until the worker has answered. */
  doc: Doc | null;
  /** Why the map could not be opened, when it could not. */
  failed: GladeError | null;
  /** The way to the worker, for everything that edits. */
  editor: EditorBridge;
  /** Where saving on this device stands, and a retry for "Not saved". */
  saving: Saving & { retry(): void };
}

const BROWSER_TIMERS = {
  set: (run: () => void, ms: number) => setTimeout(run, ms),
  clear: (handle: unknown) => clearTimeout(handle as ReturnType<typeof setTimeout>),
  now: () => performance.now(),
};

export function useMapCopy(
  open: OpenEditor,
  planner: GamePlanner,
  maps: MapStore,
  onError: (error: GladeError) => void,
): MapCopy {
  const editor = useMemo(() => open(), [open]);
  const [failed, setFailed] = useState<GladeError | null>(null);
  const report = useRef(onError);
  useEffect(() => {
    report.current = onError;
  }, [onError]);
  const autosave = useMemo(() => {
    const { map } = planner;
    return createAutosave({
      copy: editor,
      file: (doc) => writeMapFile(doc, map),
      store: maps,
      key: { game: map.game, map: map.id },
      timers: BROWSER_TIMERS,
    });
  }, [editor, planner, maps]);
  useEffect(() => {
    let current = true;
    const { map, name } = planner;
    const key = { game: map.game, map: map.id };
    const opening = { key, name, catalog: map.catalog };
    const said = (error: GladeError) => report.current(error);
    void openKeptMap(editor, maps, opening, said, () => current).then((opened) => {
      if (!current || !opened) return;
      const { loaded, unread } = opened;
      setFailed(loaded.ok ? null : loaded.error);
      if (!loaded.ok) return;
      autosave.begin();
      if (unread) autosave.refused(unread);
    });
    const onHide = () => {
      if (document.visibilityState === "hidden") autosave.flush();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", autosave.flush);
    return () => {
      current = false;
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", autosave.flush);
      // The copy is saved before the bridge forgets it.
      autosave.end();
      editor.close();
    };
  }, [editor, planner, maps, autosave]);
  const doc = useSyncExternalStore(editor.subscribe, editor.doc);
  const saving = useSyncExternalStore(autosave.subscribe, autosave.saving);
  // A failed save is logged once, when it is news.
  useEffect(() => {
    if (saving.error) report.current(saving.error);
  }, [saving.error]);
  return { doc, failed, editor, saving: { ...saving, retry: autosave.retry } };
}
