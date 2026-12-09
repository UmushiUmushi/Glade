// The problems chip's messages for the page (docs/planner/screen.md, Problems): a change the rules
// refused adds a message per rule, in the map's own words (GamePlanner.ruleText); Dismiss and
// Dismiss all take them away. The chip itself (@glade/planner, ProblemsChip) shows them. Another
// map is another page, so its messages start empty.

import type { Violation } from "@glade/core";
import { NO_PROBLEMS, problemsReducer } from "@glade/planner";
import { useCallback, useReducer } from "react";
import type { GamePlanner } from "../games";

export function useProblems(planner: GamePlanner) {
  const [problems, dispatch] = useReducer(problemsReducer, NO_PROBLEMS);
  const text = planner.ruleText;
  /** The rules that refused a change, in the order the check found them. */
  const refused = useCallback(
    (violations: readonly Violation[]) =>
      dispatch({ type: "refused", rules: violations.map((v) => v.ruleId), text }),
    [text],
  );
  const dismiss = useCallback((ruleId: string) => dispatch({ type: "dismiss", ruleId }), []);
  const dismissAll = useCallback(() => dispatch({ type: "dismiss-all" }), []);
  return { problems, refused, dismiss, dismissAll };
}
