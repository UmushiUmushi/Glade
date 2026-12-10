// The worker's side of the editor, without a thread: every request and answer is copied the way a
// message between threads is (structuredClone), so nothing here leans on shared objects. Loading
// a map (new, given, or read from a file), a transaction, an undo and a redo each answering with a
// patch, previews of which only the newest runs, a new catalog keeping the undo history, and bad
// requests answered, not thrown.

import { gridLayer, type Catalog, type Doc } from "@glade/core";
import { err, gladeError, ok, type GladeError, type Result } from "@glade/errors";
import { describe, expect, it } from "vitest";
import {
  applyPatch,
  createEditorHost,
  serveEditor,
  type EditableMap,
  type EditorAnswers,
  type EditorAsk,
  type EditorAsks,
  type EditorReply,
  type EditorRequest,
  type TxAnswer,
} from "../src";
import { newYard, ops, thing, yardMap } from "./toy";

const BENCHES: Catalog = { entries: [{ type: "bench", kind: "thing" }] };
const paint = (x: number, v = "w") => [{ op: "setCell", x, y: 0, v }];

/** A host whose answers are kept, and whose deferred work runs when the test says. */
function host(
  find: (game: string, map: string) => EditableMap | undefined = (game, map) =>
    game === "toy" && map === "yard" ? { map: yardMap, ops } : undefined,
) {
  const replies: EditorReply[] = [];
  const deferred: (() => void)[] = [];
  let id = 0;
  const editor = createEditorHost({
    find,
    post: (reply) => replies.push(structuredClone(reply)),
    defer: (run) => deferred.push(run),
  });
  /** Send a request; its answer, if it came at once. */
  function send<K extends EditorAsk>(type: K, body: EditorAsks[K]) {
    const request = structuredClone({ ...body, id: ++id, type }) as EditorRequest;
    editor.receive(request);
    return answerTo<K>(request.id);
  }
  const answerTo = <K extends EditorAsk>(to: number) =>
    replies.find((r) => r.id === to)?.result as
      (EditorReply["result"] & { value?: EditorAnswers[K] }) | undefined;
  const runDeferred = () => deferred.splice(0).forEach((run) => run());
  /** Send a request that must work; its value. */
  function ask<K extends EditorAsk>(type: K, body: EditorAsks[K]): EditorAnswers[K] {
    const result = send(type, body);
    if (!result?.ok) throw new Error(`${type} failed: ${JSON.stringify(result)}`);
    return result.value as EditorAnswers[K];
  }
  return { send, ask, answerTo, runDeferred, replies, deferred, lastId: () => id };
}

/** The yard, with a reader for its files: here the map as JSON. */
function fileYard(game: string, map: string) {
  if (game !== "toy" || map !== "yard") return undefined;
  const read = (text: string): Result<Doc, GladeError> => {
    try {
      return ok(JSON.parse(text) as Doc);
    } catch {
      return err(gladeError("GLD-FILE-001", { detail: { reason: "not JSON" } }));
    }
  };
  return { map: yardMap, ops, read };
}

/** A host with a new yard loaded, and the screen's copy of it. */
function loaded(catalog: Catalog = BENCHES) {
  const h = host();
  const { doc } = h.ask("load", {
    source: { kind: "new", game: "toy", map: "yard", name: "main" },
    catalog,
  });
  if (!doc) throw new Error("a new map comes back");
  return { ...h, doc };
}

const cells = (doc: Doc) => gridLayer<string>(doc, "ground").cells;
const follow = (doc: Doc, patch: TxAnswer["patch"]): Doc => {
  const next = applyPatch(doc, patch);
  if (!next.ok) throw new Error("the patch doesn't fit the copy");
  return next.value;
};

describe("loading", () => {
  it("makes a new map of the map type and sends it back", () => {
    const { doc } = loaded();
    expect(doc).toEqual({ ...newYard(), meta: doc.meta });
    expect(doc.name).toBe("main");
  });

  it("loads a map it is given, and sends none back", () => {
    const h = host();
    const yard = follow(newYard(), {
      changes: [{ kind: "cell", layer: "ground", x: 0, y: 0, before: "g", after: "w" }],
    });
    expect(h.ask("load", { source: { kind: "doc", doc: yard }, catalog: BENCHES })).toEqual({});
    // The loaded map is the one it edits: painting the same cell again changes nothing.
    expect(h.ask("transact", { ops: paint(0), label: "Paint" }).status).toBe("unchanged");
  });

  it("reads a map file with its map type's reader, and sends the map back", () => {
    const h = host(fileYard);
    const yard = follow(newYard(), {
      changes: [{ kind: "cell", layer: "ground", x: 0, y: 0, before: "g", after: "w" }],
    });
    const text = JSON.stringify(yard);
    const { doc } = h.ask("load", {
      source: { kind: "file", game: "toy", map: "yard", text },
      catalog: BENCHES,
    });
    expect(doc).toEqual(yard);
    // The map it read is the one it edits, with no undo history.
    expect(h.ask("transact", { ops: paint(0), label: "Paint" }).status).toBe("unchanged");
    expect(h.ask("undo", {})).toBeNull();
  });

  it("refuses a file it can't read, a file of another map, and a map type that reads none", () => {
    const file = (text: string) => ({ kind: "file" as const, game: "toy", map: "yard", text });
    const h = host(fileYard);
    expect(h.send("load", { source: file("{"), catalog: BENCHES })).toMatchObject({
      ok: false,
      error: { code: "GLD-FILE-001", detail: { reason: "not JSON" } },
    });
    const attic = JSON.stringify({ ...newYard(), map: "attic" });
    expect(h.send("load", { source: file(attic), catalog: BENCHES })).toMatchObject({
      ok: false,
      error: { code: "GLD-FILE-001", detail: { reason: "a map of toy/attic" } },
    });
    expect(host().send("load", { source: file("{}"), catalog: BENCHES })).toMatchObject({
      ok: false,
      error: { code: "GLD-CHECK-001", detail: { reason: "this map type reads no files" } },
    });
  });

  it("refuses a map type it doesn't have, and requests before a map is loaded", () => {
    const h = host();
    const none = h.send("load", {
      source: { kind: "new", game: "toy", map: "attic", name: "x" },
      catalog: BENCHES,
    });
    expect(none).toMatchObject({
      ok: false,
      error: { code: "GLD-CHECK-001", detail: { reason: "no such map" } },
    });
    for (const result of [
      h.send("undo", {}),
      h.send("transact", { ops: paint(0), label: "Paint" }),
    ]) {
      expect(result).toMatchObject({ ok: false, error: { detail: { reason: "no map loaded" } } });
    }
    h.send("preview", { ops: paint(0), token: 1 });
    h.runDeferred();
    expect(h.answerTo(h.lastId())).toMatchObject({
      ok: false,
      error: { detail: { reason: "no map loaded" } },
    });
  });

  it("answers a ping with or without a map", () => {
    expect(host().send("ping", {})).toEqual({ ok: true, value: null });
  });

  it("starts the undo history again", () => {
    const h = loaded();
    h.ask("transact", { ops: paint(0), label: "Paint" });
    h.ask("load", { source: { kind: "doc", doc: newYard() }, catalog: BENCHES });
    expect(h.ask("undo", {})).toBeNull();
  });
});

describe("a transaction, an undo and a redo", () => {
  it("each come back as a patch, never as the map", () => {
    const h = loaded();
    const done = h.ask("transact", { ops: paint(0), label: "Paint" });
    expect(done.status).toBe("committed");
    expect(done.patch.changes).toEqual([
      { kind: "cell", layer: "ground", x: 0, y: 0, before: "g", after: "w" },
    ]);
    expect(Object.keys(done).sort()).toEqual([
      "added",
      "leftOut",
      "patch",
      "region",
      "status",
      "violations",
    ]);
    const undone = h.ask("undo", {});
    expect(undone).toEqual({
      label: "Paint",
      patch: { changes: [{ kind: "cell", layer: "ground", x: 0, y: 0, before: "w", after: "g" }] },
    });
    expect(h.ask("redo", {})).toEqual({ label: "Paint", patch: done.patch });
    expect(h.ask("redo", {})).toBeNull();
  });

  it("let a copy follow the worker's map exactly", () => {
    const h = loaded();
    let copy = h.doc;
    copy = follow(copy, h.ask("transact", { ops: paint(0), label: "Paint" }).patch);
    copy = follow(
      copy,
      h.ask("transact", { ops: [{ op: "put", thing: thing("b1", 2, 1) }], label: "Put" }).patch,
    );
    copy = follow(copy, h.ask("undo", {})?.patch ?? { changes: [] });
    copy = follow(copy, h.ask("undo", {})?.patch ?? { changes: [] });
    expect(copy).toEqual(h.doc);
    copy = follow(copy, h.ask("redo", {})?.patch ?? { changes: [] });
    expect(cells(copy)[0][0]).toBe("w");
    // The worker's own map agrees: the same paint again changes nothing there.
    expect(h.ask("transact", { ops: paint(0), label: "Paint" }).status).toBe("unchanged");
  });

  it("answer a rejected or lenient change with its problems", () => {
    const h = loaded();
    const rejected = h.ask("transact", { ops: paint(1, "x"), label: "Bad" });
    expect(rejected.status).toBe("rejected");
    expect(rejected.added.map((v) => v.ruleId)).toEqual(["R1"]);
    expect(h.ask("undo", {})).toBeNull();
    expect(h.ask("transact", { ops: paint(1, "x"), label: "Kept", mode: "lenient" }).status).toBe(
      "committed",
    );
  });

  it("answer an op that fails or throws with an error, and go on", () => {
    const h = loaded();
    expect(h.send("transact", { ops: [{ op: "explode" }], label: "Boom" })).toMatchObject({
      ok: false,
      error: { code: "GLD-CHECK-001", detail: { reason: "op threw" } },
    });
    expect(h.ask("transact", { ops: paint(0), label: "Paint" }).status).toBe("committed");
  });

  it("answer with an error when the map type itself throws", () => {
    const broken = {
      ...yardMap,
      newDoc: () => {
        throw new Error("no doc");
      },
    };
    const h = host(() => ({ map: broken, ops }));
    const result = h.send("load", {
      source: { kind: "new", game: "toy", map: "yard", name: "x" },
      catalog: BENCHES,
    });
    expect(result).toMatchObject({ ok: false, error: { detail: { reason: "the editor threw" } } });
  });
});

describe("previews", () => {
  it("check ops and keep nothing", () => {
    const h = loaded();
    expect(h.send("preview", { ops: paint(0), token: 1 })).toBeUndefined();
    h.runDeferred();
    expect(h.answerTo<"preview">(h.lastId())).toMatchObject({
      ok: true,
      value: { status: "committed" },
    });
    expect(h.ask("undo", {})).toBeNull();
    expect(h.ask("transact", { ops: paint(0), label: "Paint" }).status).toBe("committed");
  });

  it("of two that wait, only the newest runs: the older is told it was superseded", () => {
    const h = loaded();
    h.send("preview", { ops: paint(1, "x"), token: 1 });
    const older = h.lastId();
    h.send("preview", { ops: paint(0), token: 2 });
    expect(h.answerTo(older)).toEqual({ ok: true, value: { status: "superseded" } });
    expect(h.deferred).toHaveLength(1);
    h.runDeferred();
    expect(h.answerTo<"preview">(h.lastId())).toMatchObject({
      ok: true,
      value: { status: "committed" },
    });
    expect(h.replies.filter((r) => r.id === older)).toHaveLength(1);
  });

  it("an out-of-date token never runs", () => {
    const h = loaded();
    h.send("preview", { ops: paint(0), token: 5 });
    h.runDeferred();
    expect(h.send("preview", { ops: paint(0), token: 4 })).toEqual({
      ok: true,
      value: { status: "superseded" },
    });
    expect(h.deferred).toHaveLength(0);
  });

  it("run on the map as it is by then: after the requests that were waiting", () => {
    const h = loaded();
    h.send("preview", { ops: paint(0), token: 1 });
    const preview = h.lastId();
    h.ask("transact", { ops: paint(0), label: "Paint" });
    h.runDeferred();
    expect(h.answerTo<"preview">(preview)).toMatchObject({
      ok: true,
      value: { status: "unchanged" },
    });
  });
});

describe("a new catalog", () => {
  it("binds again and keeps the undo history", () => {
    const h = loaded();
    h.ask("transact", { ops: paint(0), label: "Paint" });
    const lamp = { op: "putKnown", thing: { ...thing("l1", 1, 1), type: "lamp" } };
    expect(h.send("transact", { ops: [lamp], label: "Lamp" })).toMatchObject({
      ok: false,
      error: { detail: { reason: "not in the catalog" } },
    });
    const withLamps: Catalog = { entries: [...BENCHES.entries, { type: "lamp", kind: "thing" }] };
    expect(h.ask("setCatalog", { catalog: withLamps })).toBeNull();
    // The new catalog is the one the ops and the rules see now.
    expect(h.ask("transact", { ops: [lamp], label: "Lamp" }).status).toBe("committed");
    // Both steps are there to undo: the one from before the new catalog too.
    expect(h.ask("undo", {})?.label).toBe("Lamp");
    expect(h.ask("undo", {})?.label).toBe("Paint");
    expect(h.ask("undo", {})).toBeNull();
  });
});

describe("serveEditor", () => {
  /** A worker's scope: messages in, answers out. */
  function port(refuse: (reply: EditorReply) => boolean = () => false) {
    const sent: EditorReply[] = [];
    let listener: (event: { data: unknown }) => void = () => {};
    return {
      sent,
      receive: (request: EditorRequest) => listener({ data: request }),
      postMessage(reply: EditorReply) {
        if (refuse(reply)) throw new DOMException("could not be cloned", "DataCloneError");
        sent.push(reply);
      },
      addEventListener(_type: "message", l: (event: { data: unknown }) => void) {
        listener = l;
      },
    };
  }
  const find = () => ({ map: yardMap, ops });
  const load: EditorRequest = {
    id: 1,
    type: "load",
    source: { kind: "doc", doc: newYard() },
    catalog: BENCHES,
  };

  it("answers the messages it hears, previews a moment later", async () => {
    const p = port();
    serveEditor(p, find);
    p.receive(load);
    p.receive({ id: 2, type: "preview", ops: paint(0), token: 1 });
    expect(p.sent.map((r) => r.id)).toEqual([1]);
    await new Promise((done) => setTimeout(done, 5));
    expect(p.sent.map((r) => r.id)).toEqual([1, 2]);
  });

  it("sends an error without its cause when the cause can't cross", () => {
    const p = port((reply) => !reply.result.ok && reply.result.error.cause !== undefined);
    serveEditor(p, find);
    p.receive(load);
    p.receive({ id: 2, type: "transact", ops: [{ op: "explode" }], label: "Boom" });
    expect(p.sent[1]).toEqual({
      id: 2,
      result: {
        ok: false,
        error: expect.objectContaining({
          code: "GLD-CHECK-001",
          detail: { op: "explode", reason: "op threw" },
        }),
      },
    });
    expect(p.sent[1].result).not.toHaveProperty("error.cause");
  });

  it("says so when an answer itself can't cross", () => {
    let refused = false;
    const p = port((reply) => reply.result.ok && !refused && (refused = true));
    serveEditor(p, find);
    p.receive(load);
    expect(p.sent[0]).toMatchObject({
      id: 1,
      result: { ok: false, error: { detail: { reason: "the answer can't be sent" } } },
    });
  });
});
