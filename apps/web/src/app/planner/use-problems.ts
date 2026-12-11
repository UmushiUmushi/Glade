// The problems chip's messages for the page (docs/planner/screen.md, Problems): a change the rules
// refused adds a message per rule, in the map's own words (GamePlanner.ruleText); a save that
// failed adds "Couldn't save your changes", which goes once a save works; a paint tool on a hidden
// layer adds "Paths are hidden"; Dismiss and Dismiss all take them away. The chip itself
// (@glade/planner, ProblemsChip) shows them. Another map is another page, so its messages start
// empty.

import type { Violation } from "@glade/core";
import {
  NO_PROBLEMS,
  problemsReducer,
  SAVE_PROBLEM,
  SAVE_PROBLEM_ID,
  type ProblemsAction,
  type RuleText,
} from "@glade/planner";
import { useCallback, useEffect, useReducer, type Dispatch } from "react";
import type { Saving } from "../../platform/saving";
import type { GamePlanner } from "../games";

/** Each failed save that is news adds the save's message; a save that works takes it away. */
function useSaveMessage(saving: Saving | undefined, dispatch: Dispatch<ProblemsAction>) {
  const failures = saving?.failures ?? 0;
  const state = saving?.state;
  useEffect(() => {
    if (failures > 0) dispatch({ type: "note", id: SAVE_PROBLEM_ID, text: SAVE_PROBLEM });
  }, [failures, dispatch]);
  useEffect(() => {
    if (state === "saved") dispatch({ type: "dismiss", ruleId: SAVE_PROBLEM_ID });
  }, [state, dispatch]);
}

export function useProblems(planner: GamePlanner, saving?: Saving) {
  const [problems, dispatch] = useReducer(problemsReducer, NO_PROBLEMS);
  useSaveMessage(saving, dispatch);
  const text = planner.ruleText;
  /** The rules that refused a change, in the order the check found them. */
  const refused = useCallback(
    (violations: readonly Violation[]) =>
      dispatch({ type: "refused", rules: violations.map((v) => v.ruleId), text }),
    [text],
  );
  /** A message no rule sent, by its own id ("Paths are hidden"). */
  const note = useCallback(
    (id: string, words: RuleText) => dispatch({ type: "note", id, text: words }),
    [],
  );
  const dismiss = useCallback((ruleId: string) => dispatch({ type: "dismiss", ruleId }), []);
  const dismissAll = useCallback(() => dispatch({ type: "dismiss-all" }), []);
  return { problems, refused, note, dismiss, dismissAll };
}
