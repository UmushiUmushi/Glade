// The action pipeline's runner (docs/planner/internals.md): Capture, Interpret, Plan, Check and
// Present, in order, for one action. Every run takes a new action id; each step's log line carries
// it as its trace, with the step as its span, so Settings → Debugging shows the action's lines
// together. Capture, Interpret and Plan are pure; Check is the editor worker's transaction; only
// Present changes the screen. A step that fails goes straight to Present, with its error. Select
// changes no map: Plan works out the new selection, Check has nothing to run, and Present shows it.
// A command for the selection (the selection bar's buttons and their keys) runs the same steps:
// Rotate and Delete act on the things selected. So does a drag let go: Move moves the things it
// carries. And so does a paint stroke: PaintPath and ErasePath paint and erase the paths it
// covered, leaving out the cells a rule refuses (the answer names them, `leftOut`). And so does a
// select tool's shape let go: SelectShape works out the selection after it, as Select does.

import type { ThingRef } from "@glade/core";
import type { TxAnswer } from "@glade/edit";
import { err, toGladeError, type GladeError, type Result } from "@glade/errors";
import type { IntentName, Logger, plannerEvents } from "@glade/logging";
import {
  capture,
  interpret,
  planOps,
  type InputEvent,
  type MapOp,
  type PlanContext,
  type Press,
  type ToolInHand,
} from "./steps";

/** How an action ended, for the screen. */
export type Outcome =
  /**
   * Nothing to do: no card in hand, the click was off the ground or the grid, a command came with
   * nothing selected, a drag was let go off the ground, off the grid or where it started, or a
   * stroke covered no cell.
   */
  | { action: string; result: "none" }
  /**
   * The map changed (`answer.patch`), the copy has followed; or the rules refused (`answer.added`).
   * A stroke names the cells it left out, and the rules that kept them (`answer.leftOut`).
   */
  | { action: string; result: "committed" | "rejected" | "unchanged"; answer: TxAnswer }
  /**
   * A click with the Pointer, or a select tool's shape: the selection after it (the same list when
   * nothing changed).
   */
  | { action: string; result: "selected"; selection: readonly ThingRef[] }
  | { action: string; result: "failed"; error: GladeError };

export interface PipelineDeps {
  /** A new action id: a_0001, a_0002, … */
  newAction(): string;
  log: Logger<typeof plannerEvents>;
  /** Monotonic milliseconds (performance.now). */
  now(): number;
  /** The map point under a point of the map's box (Capture reads the screen with it). */
  pointAt(at: { x: number; y: number }): { x: number; y: number } | null;
  /** The thing the Pointer picks there (Capture reads it too); left out: none. */
  thingAt?(at: { x: number; y: number }, pointerType: string): ThingRef | null;
  /** The tool in hand, for Interpret. */
  hand(): ToolInHand;
  /** The map, its copy and the mode, for Plan: null while no map is loaded. */
  context(): PlanContext | null;
  /**
   * Step 4: the editor worker runs the ops as one transaction, and the rules check it. It is one
   * undo step, named `label` ("place 1 item"), made in `mode`.
   */
  transact(
    ops: readonly MapOp[],
    label: string,
    mode: string,
  ): Promise<Result<TxAnswer, GladeError>>;
  /** Step 5's change to the screen. */
  present?(outcome: Outcome): void;
}

/** Op names and how many of each, for the log. */
function opCounts(ops: readonly { op: string }[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const { op } of ops) counts[op] = (counts[op] ?? 0) + 1;
  return counts;
}

const tenth = (ms: number) => Math.round(ms * 10) / 10;

/** How many cells the rules left out of a stroke: each cell once. */
function leftOutCount(answer: TxAnswer): number {
  return new Set(answer.leftOut.flatMap((v) => v.cells.map((c) => `${c.grid}|${c.x},${c.y}`))).size;
}

/**
 * Step 4's line: what the transaction did, the rules that refused it, the cells they left out of a
 * stroke, how long it took.
 */
function logCheck(
  log: PipelineDeps["log"],
  answer: TxAnswer,
  run: { intent: IntentName; ops: readonly { op: string }[]; mode: string; ms: number },
  context: { trace: string; span: string },
) {
  const { intent, mode, ms } = run;
  const out = leftOutCount(answer);
  const leftOut = out ? { leftOut: out } : {};
  if (answer.status === "committed") {
    const changes = answer.patch.changes.length;
    const ops = opCounts(run.ops);
    log.log("planner.action.committed", { intent, ops, changes, mode, ms, ...leftOut }, context);
  } else if (answer.status === "rejected") {
    const rules = [...new Set(answer.added.map((v) => v.ruleId))];
    log.log("planner.action.rejected", { intent, rules, mode, ms }, context);
  } else {
    log.log("planner.action.unchanged", { intent, mode, ms, ...leftOut }, context);
  }
}

/** Step 4, Check: the editor worker's transaction, a throw turned into an error. */
async function check(
  deps: PipelineDeps,
  ops: readonly MapOp[],
  step: { label: string; mode: string },
): Promise<Result<TxAnswer, GladeError>> {
  try {
    return await deps.transact(ops, step.label, step.mode);
  } catch (thrown) {
    return err(toGladeError(thrown));
  }
}

/**
 * Step 5, Present: the only step that changes anything, and where every run ends. It logs a
 * failed step's error once, under the action id, with that step as its span.
 */
function presenter(deps: PipelineDeps, action: string, started: number) {
  return (outcome: Outcome): Outcome => {
    const { log } = deps;
    if (outcome.result === "failed") {
      log.error(outcome.error, { trace: action, span: outcome.error.step });
    }
    let result = outcome.result;
    try {
      deps.present?.(outcome);
    } catch (thrown) {
      log.error(toGladeError(thrown), { trace: action, span: "present" });
      result = "failed";
    }
    const ms = tenth(deps.now() - started);
    log.log("planner.action.presented", { result, ms }, { trace: action, span: "present" });
    return outcome;
  };
}

/**
 * Step 1's line: a click (the pointer, the view, where it landed), a drag let go (the pointer, the
 * view, whether on the ground), a paint stroke (the pointer, the view, how many cells it covered),
 * or a command and its source.
 */
function captured(input: InputEvent) {
  if (input.input === "shape") {
    const { pointer, view, shape, things } = input;
    return { input: "shape", pointer, view, shape, things: things.length } as const;
  }
  if (input.input === "stroke") {
    const { pointer, view, cells } = input;
    return { input: "stroke", pointer, view, cells: cells.length } as const;
  }
  if (input.input === "drop") {
    const { pointer, view, point } = input;
    return { input: "drop", pointer, view, onMap: point !== null } as const;
  }
  if (input.input !== "click") {
    const { input: from, command, view } = input;
    return { input: from, command, view };
  }
  const { pointer, view, point, thing } = input;
  return { input: "click", pointer, view, onMap: point !== null, onThing: thing !== null } as const;
}

/**
 * Runs one action, from a click on the map, a drag let go on it, a paint stroke, or a command for
 * the selection, to the screen. Never throws.
 */
export async function runAction(press: Press, deps: PipelineDeps): Promise<Outcome> {
  const action = deps.newAction();
  const { log } = deps;
  const at = (span: string) => ({ trace: action, span });
  const present = presenter(deps, action, deps.now());
  const failed = (error: GladeError) => present({ action, result: "failed", error });

  // Step 1, Capture.
  const input = capture(press, { pointAt: deps.pointAt, thingAt: deps.thingAt });
  if (!input.ok) return failed(input.error);
  log.log("planner.action.captured", captured(input.value), at("capture"));

  // Step 2, Interpret: a command acts on what is selected.
  const hand = deps.hand();
  const context = deps.context();
  const intent = interpret(input.value, hand, context?.selected ?? []);
  if (!intent.ok) return failed(intent.error);
  const kind = intent.value?.kind ?? "none";
  log.log("planner.action.interpreted", { tool: hand.tool, intent: kind }, at("interpret"));
  if (!intent.value || !context) return present({ action, result: "none" });

  // Step 3, Plan.
  const plan = planOps(intent.value, context);
  if (!plan.ok) return failed(plan.error);
  const { ops, label, selection } = plan.value;
  const { mode } = context;
  const run = { intent: intent.value.kind, ops, mode };
  log.log("planner.action.planned", { ...run, ops: opCounts(ops) }, at("plan"));
  // A selection is no map edit: there is nothing for Check to run.
  if (selection) return present({ action, result: "selected", selection });

  // Step 4, Check.
  const checking = deps.now();
  const checked = await check(deps, ops, { label, mode });
  if (!checked.ok) return failed(checked.error);
  logCheck(log, checked.value, { ...run, ms: tenth(deps.now() - checking) }, at("check"));
  return present({ action, result: checked.value.status, answer: checked.value });
}
