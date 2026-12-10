// The problems chip's messages (docs/planner/screen.md, Problems): why a change was refused, in the
// game's words. Each message is one rule: its title, and under Details the explanation and a fix
// tip, from the game's rule text. The same rule again counts up on its message ("×3") and makes it
// the newest; at most 6 are kept, the oldest going first. Messages stay until they are dismissed.
// A new message shows on the chip, which widens with its title, and closes by itself after
// 4 seconds; the pointer or the keyboard on the chip pause the 4 seconds (`messageTimer`). A
// message can come from something other than a rule, by its own id: a save that failed
// ("Couldn't save your changes"), which goes again once a save works. Pure functions, so these
// rules are tested without a screen.

import type { RuleDoc } from "@glade/core";

/** A rule's friendly words, from the game's ui package. */
export interface RuleText {
  /** What went wrong, in a few words: "Items overlap". */
  title: string;
  /** The rule, plainly: "Two items can't share the same space." */
  explanation: string;
  /** What to do about it: "Move one of them." */
  fix: string;
}

/** A map's rule text, by rule id. */
export type RuleTextTable = Readonly<Record<string, RuleText>>;

/** The most messages the chip keeps. */
export const MAX_PROBLEMS = 6;

/** How long a new message shows on the chip before it closes by itself (Q-37). */
export const MESSAGE_SHOW_MS = 4000;

/** The least time a message still shows once the pointer or the keyboard has left the chip. */
export const MESSAGE_LEAVE_MS = 1500;

export interface ProblemMessage extends RuleText {
  /** The rule it is about, or the id of a message no rule sent ("save"): one message per id. */
  ruleId: string;
  /** How many times the rule refused a change: 1, then "×2", "×3"… */
  count: number;
}

export interface Problems {
  /** Newest first. */
  messages: readonly ProblemMessage[];
  /** Counts the refusals that brought a message, so the chip knows when a new one came. */
  arrivals: number;
  /** What screen readers heard last: the newest arrival (`arrivalText`), kept when one goes. */
  heard: string;
}

export const NO_PROBLEMS: Problems = { messages: [], arrivals: 0, heard: "" };

export type ProblemsAction =
  /** A change was refused by these rules (in the rulebook's order). */
  | { type: "refused"; rules: readonly string[]; text: RuleTextTable }
  /** A message no rule sent, by its own id: a failed save. It arrives as a rule's does. */
  | { type: "note"; id: string; text: RuleText }
  | { type: "dismiss"; ruleId: string }
  | { type: "dismiss-all" };

/** The id of the message a failed save adds. */
export const SAVE_PROBLEM_ID = "save";

/** The message a failed save adds (docs/planner/screen.md, Save status and sharing). */
export const SAVE_PROBLEM: RuleText = {
  title: "Couldn't save your changes",
  explanation:
    "This browser can't keep changes on this device. A private window keeps nothing, and a full disk has no room.",
  fix: "Your changes stay while this page is open. Try again from the save status.",
};

/**
 * The note a paint tool adds when the layer it paints is hidden (docs/planner/behaviour.md, Paint
 * tools): "Paths are hidden", by the Layers row's name. One message per row.
 */
export function hiddenLayerNote(row: { id: string; label: string }): {
  id: string;
  text: RuleText;
} {
  return {
    id: `hidden:${row.id}`,
    text: {
      title: `${row.label} are hidden`,
      explanation: `Nothing changes what you can't see: ${row.label} are hidden in Layers, so nothing was painted.`,
      fix: `Show ${row.label} in Layers, then paint again.`,
    },
  };
}

/** A rule's words, or plain ones for a rule the table lacks (the contract tests prevent it). */
export function ruleTextOf(ruleId: string, text: RuleTextTable): RuleText {
  return Object.hasOwn(text, ruleId)
    ? text[ruleId]
    : { title: "Can't do that here", explanation: `Rule ${ruleId} refused the change.`, fix: "" };
}

/** One message arrives: a new one, or its old one counted up; either way the newest. */
function arrive(messages: readonly ProblemMessage[], ruleId: string, text: RuleText) {
  const old = messages.find((m) => m.ruleId === ruleId);
  const others = messages.filter((m) => m.ruleId !== ruleId);
  const message = old ? { ...old, count: old.count + 1 } : { ...text, ruleId, count: 1 };
  return [message, ...others].slice(0, MAX_PROBLEMS);
}

export function problemsReducer(state: Problems, action: ProblemsAction): Problems {
  switch (action.type) {
    case "refused": {
      const rules = [...new Set(action.rules)];
      if (rules.length === 0) return state;
      // The first rule is the main reason: it arrives last, so it is the newest.
      const messages = rules.reduceRight(
        (list, id) => arrive(list, id, ruleTextOf(id, action.text)),
        state.messages,
      );
      return { messages, arrivals: state.arrivals + 1, heard: arrivalText(messages) };
    }
    case "note": {
      const messages = arrive(state.messages, action.id, action.text);
      return { messages, arrivals: state.arrivals + 1, heard: arrivalText(messages) };
    }
    case "dismiss":
      // A message that isn't there (a save that worked with nothing to take back) changes nothing.
      if (!state.messages.some((m) => m.ruleId === action.ruleId)) return state;
      return { ...state, messages: state.messages.filter((m) => m.ruleId !== action.ruleId) };
    case "dismiss-all":
      return { ...state, messages: [] };
  }
}

const messagesWord = (n: number) => `${n} ${n === 1 ? "message" : "messages"}`;

/** A message's title with its count: "Items overlap, 3 times". */
export function timesText(message: ProblemMessage): string {
  return message.count > 1 ? `${message.title}, ${message.count} times` : message.title;
}

/**
 * The chip's name: the newest title while it shows, the count, and what a click does:
 * "New: Items overlap. 2 messages. Show details".
 */
export function chipName(problems: Problems, show: { showing: boolean; open: boolean }): string {
  const newest = problems.messages[0];
  const what = show.showing && newest ? `New: ${newest.title}. ` : "";
  return `${what}${messagesWord(problems.messages.length)}. ${show.open ? "Hide" : "Show"} details`;
}

/** What screen readers hear when a message arrives: "New: Items overlap, 2 times. 1 message." */
export function arrivalText(messages: readonly ProblemMessage[]): string {
  const newest = messages[0];
  if (!newest) return "";
  return `New: ${timesText(newest)}. ${messagesWord(messages.length)}.`;
}

/**
 * What a map's rule text lacks: every rule of its rulebook (but the informational ones) needs a
 * title, an explanation and a fix tip, and the table holds nothing else. [] when it is whole.
 */
export function ruleTextGaps(rulebook: readonly RuleDoc[], text: RuleTextTable): string[] {
  const gaps: string[] = [];
  const rules = rulebook.filter((r) => !r.info).map((r) => r.id);
  for (const id of rules) {
    if (!Object.hasOwn(text, id)) {
      gaps.push(`${id}: no text`);
      continue;
    }
    const { title, explanation, fix } = text[id];
    if (!title?.trim()) gaps.push(`${id}: no title`);
    if (!explanation?.trim()) gaps.push(`${id}: no explanation`);
    if (!fix?.trim()) gaps.push(`${id}: no fix tip`);
  }
  for (const id of Object.keys(text)) {
    if (!rules.includes(id)) gaps.push(`${id}: not a rule of this map`);
  }
  return gaps;
}

/** setTimeout and clearTimeout, and a clock: the browser's, or a test's. */
export interface Timers {
  set(run: () => void, ms: number): unknown;
  clear(handle: unknown): void;
  now(): number;
}

/**
 * How long a new message shows: it closes by itself after `MESSAGE_SHOW_MS`. While the pointer or
 * the keyboard is on it (`hold`), the time stops; when they leave (`release`), what was left runs
 * on, at least `MESSAGE_LEAVE_MS`. `show` starts it again for a newer message; `stop` ends it.
 */
export function messageTimer(onClose: () => void, timers: Timers) {
  let handle: unknown = null;
  let left = 0;
  let since = 0;
  let held = false;
  let running = false;
  const cancel = () => {
    if (handle !== null) timers.clear(handle);
    handle = null;
  };
  const run = (ms: number) => {
    cancel();
    since = timers.now();
    left = ms;
    handle = timers.set(() => {
      handle = null;
      running = false;
      onClose();
    }, ms);
  };
  return {
    show() {
      running = true;
      if (held) {
        cancel();
        left = MESSAGE_SHOW_MS;
      } else run(MESSAGE_SHOW_MS);
    },
    hold() {
      if (held) return;
      held = true;
      if (!running) return;
      left = Math.max(0, left - (timers.now() - since));
      cancel();
    },
    release() {
      if (!held) return;
      held = false;
      if (running) run(Math.max(left, MESSAGE_LEAVE_MS));
    },
    stop() {
      running = false;
      cancel();
    },
  };
}
