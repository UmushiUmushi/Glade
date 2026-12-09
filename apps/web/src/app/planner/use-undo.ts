// Undo and Redo on the planner (docs/planner/screen.md, Undo and redo): the buttons over the map
// and the keys (Ctrl + Z; Ctrl + Y or Ctrl + Shift + Z; ⌘ on a Mac) ask the editor worker to take
// the last change back or bring it again. The bridge keeps the steps beside the worker's history
// and the page's copy follows the patch, so the Plan and 3D show it at once. Each step goes back to
// the mode it was made in. A load or a replaced worker starts the steps again: both buttons grey.

import type { UndoRedo } from "@glade/planner";
import { useCallback, useState, useSyncExternalStore } from "react";
import type { EditorBridge, SteppedNote } from "../../platform/editor-bridge";
import type { GamePlanner } from "../games";
import type { Plan } from "./use-planner";

/**
 * Undo and Redo for the map in `editor`: the labels of the steps they would take back and bring
 * again, and what a click or a key does. Each does nothing while its list is empty.
 */
export function useUndo(editor: EditorBridge, planner: GamePlanner, plan: Plan): UndoRedo {
  const steps = useSyncExternalStore(editor.subscribe, editor.history);
  const [said, setSaid] = useState("");
  const { dispatch, mac } = plan;

  /** After a step: back to the mode it was made in, and a line for screen readers. */
  const done = useCallback(
    (step: SteppedNote, words: string) => {
      const mode = planner.modes.find((m) => m.id === step.mode);
      if (mode) dispatch({ type: "mode", mode: mode.id, drawer: !!mode.drawer });
      setSaid(`${words}: ${step.label}`);
    },
    [dispatch, planner],
  );

  const onUndo = useCallback(() => {
    if (editor.history().undo.length === 0) return;
    void editor.undo().then((answer) => {
      if (answer.ok && answer.value) done(answer.value, "Undid");
    });
  }, [editor, done]);

  const onRedo = useCallback(() => {
    if (editor.history().redo.length === 0) return;
    void editor.redo().then((answer) => {
      if (answer.ok && answer.value) done(answer.value, "Redid");
    });
  }, [editor, done]);

  return {
    undo: steps.undo.at(-1)?.label ?? null,
    redo: steps.redo.at(-1)?.label ?? null,
    onUndo,
    onRedo,
    said,
    mac,
  };
}
