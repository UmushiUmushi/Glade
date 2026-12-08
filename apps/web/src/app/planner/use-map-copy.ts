// The planner's map, as the page holds it: a read-only copy. The real map lives in the editor
// worker (docs/edit/README.md, The editor worker); the page opens a bridge to it, asks it for a
// new map of the planner's map type, and draws whatever copy the bridge holds, which is a new
// object after every change. Leaving the page closes the bridge, and its worker with it.

import type { Doc } from "@glade/core";
import type { GladeError } from "@glade/errors";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { EditorBridge, OpenEditor } from "../../platform/editor-bridge";
import type { GamePlanner } from "../games";

export interface MapCopy {
  /** The copy to draw; null until the worker has answered. */
  doc: Doc | null;
  /** Why the map could not be opened, when it could not. */
  failed: GladeError | null;
  /** The way to the worker, for everything that edits. */
  editor: EditorBridge;
}

export function useMapCopy(open: OpenEditor, planner: GamePlanner): MapCopy {
  const editor = useMemo(() => open(), [open]);
  const [failed, setFailed] = useState<GladeError | null>(null);
  useEffect(() => {
    let current = true;
    const { map, name } = planner;
    void editor
      .load({ kind: "new", game: map.game, map: map.id, name }, map.catalog)
      .then((loaded) => {
        if (current) setFailed(loaded.ok ? null : loaded.error);
      });
    return () => {
      current = false;
      editor.close();
    };
  }, [editor, planner]);
  const doc = useSyncExternalStore(editor.subscribe, editor.doc);
  return { doc, failed, editor };
}
