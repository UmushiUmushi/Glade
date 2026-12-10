// The problems chip's messages: a refusal adds one message per rule, with the rule's words; the
// same rule again counts up and comes first; at most 6 are kept; Dismiss and Dismiss all; a failed
// save's own message; the chip's name and what screen readers hear; a rule text table that lacks a
// rule fails the check; and a new message closes by itself after 4 seconds, paused while the
// pointer or keyboard is on it.

import { describe, expect, it, vi } from "vitest";
import {
  arrivalText,
  chipName,
  MAX_PROBLEMS,
  MESSAGE_LEAVE_MS,
  MESSAGE_SHOW_MS,
  messageTimer,
  NO_PROBLEMS,
  problemsReducer,
  ruleTextGaps,
  ruleTextOf,
  SAVE_PROBLEM,
  SAVE_PROBLEM_ID,
  timesText,
  type Problems,
  type ProblemsAction,
  type RuleTextTable,
} from "../src/problems";

const TEXT: RuleTextTable = {
  I1: { title: "Item can't go here", explanation: "Items stay inland.", fix: "Move it inland." },
  I2: { title: "Item needs flat ground", explanation: "Flat, dry ground.", fix: "Level it." },
  I3: { title: "Items overlap", explanation: "Two items can't share.", fix: "Move one of them." },
};

const refused = (...rules: string[]): ProblemsAction => ({ type: "refused", rules, text: TEXT });
const run = (...actions: ProblemsAction[]) => actions.reduce(problemsReducer, NO_PROBLEMS);
const ids = (p: Problems) => p.messages.map((m) => m.ruleId);

describe("problem messages", () => {
  it("a refusal adds a message with the rule's title, explanation and fix tip", () => {
    const p = run(refused("I3"));
    expect(p.messages).toEqual([
      {
        ruleId: "I3",
        title: "Items overlap",
        explanation: "Two items can't share.",
        fix: "Move one of them.",
        count: 1,
      },
    ]);
    expect(p.arrivals).toBe(1);
  });

  it("the same rule again counts up on its message and makes it the newest", () => {
    const p = run(refused("I3"), refused("I1"), refused("I3"), refused("I3"));
    expect(ids(p)).toEqual(["I3", "I1"]);
    expect(p.messages[0].count).toBe(3);
    expect(timesText(p.messages[0])).toBe("Items overlap, 3 times");
    expect(timesText(p.messages[1])).toBe("Item can't go here");
    expect(p.arrivals).toBe(4);
  });

  it("one refusal by several rules: a message each, the first rule the newest", () => {
    const p = run(refused("I1", "I2", "I1"));
    expect(ids(p)).toEqual(["I1", "I2"]);
    expect(p.messages.map((m) => m.count)).toEqual([1, 1]);
    expect(p.arrivals).toBe(1);
  });

  it("a refusal that names no rule adds nothing", () => {
    expect(run(refused())).toBe(NO_PROBLEMS);
  });

  it("keeps at most 6 messages, dropping the oldest", () => {
    const rules = ["A", "B", "C", "D", "E", "F", "G"];
    const p = run(...rules.map((r) => refused(r)));
    expect(MAX_PROBLEMS).toBe(6);
    expect(ids(p)).toEqual(["G", "F", "E", "D", "C", "B"]);
    // A repeat of a kept one keeps all six.
    expect(ids(problemsReducer(p, refused("B")))).toEqual(["B", "G", "F", "E", "D", "C"]);
  });

  it("Dismiss takes one message away; Dismiss all takes them all", () => {
    const p = run(refused("I1"), refused("I3"));
    expect(ids(problemsReducer(p, { type: "dismiss", ruleId: "I1" }))).toEqual(["I3"]);
    expect(problemsReducer(p, { type: "dismiss-all" }).messages).toEqual([]);
    // A dismissed rule starts again at one.
    const again = run(
      refused("I3"),
      refused("I3"),
      { type: "dismiss", ruleId: "I3" },
      refused("I3"),
    );
    expect(again.messages[0].count).toBe(1);
  });

  it("a failed save adds its own message, which counts up and goes once a save works", () => {
    const failed: ProblemsAction = { type: "note", id: SAVE_PROBLEM_ID, text: SAVE_PROBLEM };
    const p = run(refused("I3"), failed);
    expect(ids(p)).toEqual(["save", "I3"]);
    expect(p.messages[0]).toMatchObject({ title: "Couldn't save your changes", count: 1 });
    expect(p.heard).toBe("New: Couldn't save your changes. 2 messages.");
    expect(p.arrivals).toBe(2);
    expect(problemsReducer(p, failed).messages[0].count).toBe(2);
    const saved = problemsReducer(p, { type: "dismiss", ruleId: SAVE_PROBLEM_ID });
    expect(ids(saved)).toEqual(["I3"]);
    // Taking back a message that isn't there changes nothing.
    expect(problemsReducer(saved, { type: "dismiss", ruleId: SAVE_PROBLEM_ID })).toBe(saved);
  });

  it("a rule the table lacks still says something", () => {
    expect(ruleTextOf("Z9", TEXT).title).toBe("Can't do that here");
    expect(ruleTextOf("toString", TEXT).title).toBe("Can't do that here");
    expect(run(refused("Z9")).messages[0].explanation).toBe("Rule Z9 refused the change.");
  });
});

describe("what screen readers hear", () => {
  it("the chip's name: the new title while it shows, the count, and what a click does", () => {
    const one = run(refused("I3"));
    expect(chipName(one, { showing: true, open: false })).toBe(
      "New: Items overlap. 1 message. Show details",
    );
    expect(chipName(one, { showing: false, open: false })).toBe("1 message. Show details");
    const two = run(refused("I3"), refused("I1"));
    expect(chipName(two, { showing: false, open: true })).toBe("2 messages. Hide details");
  });

  it("a new message is read out with its title, its count and the number of messages", () => {
    expect(arrivalText([])).toBe("");
    expect(NO_PROBLEMS.heard).toBe("");
    expect(run(refused("I3")).heard).toBe("New: Items overlap. 1 message.");
    expect(run(refused("I3"), refused("I1"), refused("I3")).heard).toBe(
      "New: Items overlap, 2 times. 2 messages.",
    );
  });

  it("what was heard stays when a message is dismissed: only an arrival is news", () => {
    const p = run(refused("I1"), refused("I3"), { type: "dismiss", ruleId: "I3" });
    expect(p.heard).toBe("New: Items overlap. 2 messages.");
    expect(run(refused("I3"), { type: "dismiss-all" }).heard).toBe(
      "New: Items overlap. 1 message.",
    );
  });
});

describe("rule text gaps", () => {
  const rulebook = [
    { id: "I1", name: "a", description: "" },
    { id: "I3", name: "b", description: "" },
    { id: "W3", name: "pond", description: "", info: true as const },
  ];
  const whole: RuleTextTable = { I1: TEXT.I1, I3: TEXT.I3 };

  it("none when every rule has its title, explanation and fix tip", () => {
    expect(ruleTextGaps(rulebook, whole)).toEqual([]);
  });

  it("names a rule that is missing, or has an empty part", () => {
    expect(ruleTextGaps(rulebook, { I1: TEXT.I1 })).toEqual(["I3: no text"]);
    expect(ruleTextGaps(rulebook, { ...whole, I3: { ...TEXT.I3, title: " " } })).toEqual([
      "I3: no title",
    ]);
    expect(ruleTextGaps(rulebook, { ...whole, I3: { ...TEXT.I3, explanation: "" } })).toEqual([
      "I3: no explanation",
    ]);
    expect(ruleTextGaps(rulebook, { ...whole, I1: { ...TEXT.I1, fix: "" } })).toEqual([
      "I1: no fix tip",
    ]);
  });

  it("names text for a rule the map doesn't have, or for an informational entry", () => {
    expect(ruleTextGaps(rulebook, { ...whole, I2: TEXT.I2 })).toEqual([
      "I2: not a rule of this map",
    ]);
    expect(ruleTextGaps(rulebook, { ...whole, W3: TEXT.I2 })).toEqual([
      "W3: not a rule of this map",
    ]);
  });
});

describe("a new message's time on the chip", () => {
  const timers = {
    set: (fn: () => void, ms: number) => setTimeout(fn, ms),
    clear: (h: unknown) => clearTimeout(h as ReturnType<typeof setTimeout>),
    now: () => Date.now(),
  };

  function timer() {
    vi.useFakeTimers();
    const closed = vi.fn();
    return { t: messageTimer(closed, timers), closed };
  }

  it("closes by itself after 4 seconds", () => {
    const { t, closed } = timer();
    t.show();
    vi.advanceTimersByTime(MESSAGE_SHOW_MS - 1);
    expect(closed).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(closed).toHaveBeenCalledTimes(1);
    expect(MESSAGE_SHOW_MS).toBe(4000);
    vi.useRealTimers();
  });

  it("a newer message starts the 4 seconds again", () => {
    const { t, closed } = timer();
    t.show();
    vi.advanceTimersByTime(3000);
    t.show();
    vi.advanceTimersByTime(3000);
    expect(closed).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(closed).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("pauses while held, and runs on with what was left when let go", () => {
    const { t, closed } = timer();
    t.show();
    vi.advanceTimersByTime(1000);
    t.hold();
    t.hold();
    vi.advanceTimersByTime(60_000);
    expect(closed).not.toHaveBeenCalled();
    t.release();
    vi.advanceTimersByTime(2999);
    expect(closed).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(closed).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("shows at least 1.5 s more after it is let go", () => {
    const { t, closed } = timer();
    t.show();
    vi.advanceTimersByTime(3900);
    t.hold();
    t.release();
    t.release();
    vi.advanceTimersByTime(MESSAGE_LEAVE_MS - 1);
    expect(closed).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(closed).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("a message that comes while held waits for the hold to end", () => {
    const { t, closed } = timer();
    t.hold();
    t.show();
    vi.advanceTimersByTime(60_000);
    expect(closed).not.toHaveBeenCalled();
    t.release();
    vi.advanceTimersByTime(MESSAGE_SHOW_MS);
    expect(closed).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("stop ends it, and a hold or a let-go after does nothing", () => {
    const { t, closed } = timer();
    t.show();
    t.stop();
    t.hold();
    t.release();
    vi.advanceTimersByTime(60_000);
    expect(closed).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
});
