// The worker's side of the editor: it owns the real map, the bound map type and the editor with
// its undo history, and answers the screen's requests one at a time (docs/edit/README.md, The
// editor worker). It knows no thread: `serveEditor` joins it to a worker's messages, and tests
// call it directly. A map file it is asked to load is read by the map type's `read`, which the
// app gives (its file format), so this package knows no file format.

import { bind, type Doc, type MapDefinition } from "@glade/core";
import { err, gladeError, ok, tryCatch, type GladeError, type Result } from "@glade/errors";
import { createEditor, type Editor } from "./editor";
import type { EditorAnswers, EditorReply, EditorRequest, MapSource, TxAnswer } from "./messages";
import type { OpTable, TxResult } from "./transaction";

/** A map type the editor can open: its definition and its ops. */
export interface EditableMap {
  map: MapDefinition;
  ops: OpTable;
  /** Reads a map file of this map type; without it, no file of it opens. */
  read?(text: string): Result<Doc, GladeError>;
}

export interface EditorHostDeps {
  /** A game's map type and its ops, by their ids; undefined for one this Glade doesn't have. */
  find(game: string, map: string): EditableMap | undefined;
  post(reply: EditorReply): void;
  /** Run something after the requests that are already waiting (a timer of 0 ms). */
  defer(run: () => void): void;
}

export interface EditorHost {
  receive(request: EditorRequest): void;
}

type Request<K extends EditorRequest["type"]> = Extract<EditorRequest, { type: K }>;
type Answer<K extends keyof EditorAnswers = keyof EditorAnswers> = Result<
  EditorAnswers[K],
  GladeError
>;

/** A bug in Glade, not in the map: the request can't be answered. */
const refuse = (reason: string) => err(gladeError("GLD-CHECK-001", { detail: { reason } }));

/** A transaction's result as it is sent: everything but the map. */
function txAnswer(result: Result<TxResult, GladeError>): Answer<"transact"> {
  if (!result.ok) return result;
  const { status, patch, violations, added, region, leftOut }: TxAnswer = result.value;
  return ok({ status, patch, violations, added, region, leftOut });
}

/** The map type a load asks for, and its map: new, the screen's own, or read from a file of it. */
function opening(
  source: MapSource,
  find: EditorHostDeps["find"],
): Result<{ found: EditableMap; doc: Doc }, GladeError> {
  const [game, map] =
    source.kind === "doc" ? [source.doc.game, source.doc.map] : [source.game, source.map];
  const found = find(game, map);
  if (!found) return refuse("no such map");
  if (source.kind === "new") return ok({ found, doc: found.map.newDoc(source.name) });
  if (source.kind === "doc") return ok({ found, doc: source.doc });
  if (!found.read) return refuse("this map type reads no files");
  const read = found.read(source.text);
  if (!read.ok) return read;
  const doc = read.value;
  if (doc.game === game && doc.map === map) return ok({ found, doc });
  return err(gladeError("GLD-FILE-001", { detail: { reason: `a map of ${doc.game}/${doc.map}` } }));
}

export function createEditorHost(deps: EditorHostDeps): EditorHost {
  let open: { map: MapDefinition; editor: Editor } | null = null;
  /** The preview that runs next, and the newest token seen. */
  let waiting: Request<"preview"> | null = null;
  let newest = -Infinity;

  function load({ source, catalog }: Request<"load">): Answer<"load"> {
    const opened = opening(source, deps.find);
    if (!opened.ok) return opened;
    const { found, doc } = opened.value;
    // A new editor: its undo history starts empty.
    const editor = createEditor({ game: bind(found.map, catalog), ops: found.ops, doc });
    open = { map: found.map, editor };
    return ok(source.kind === "doc" ? {} : { doc: editor.doc() });
  }

  /** The answer to any request but a preview. */
  function answer(request: Exclude<EditorRequest, { type: "preview" }>): Answer {
    if (request.type === "ping") return ok(null);
    if (request.type === "load") return load(request);
    if (!open) return refuse("no map loaded");
    const { editor } = open;
    switch (request.type) {
      case "transact":
        return txAnswer(editor.transact(request.ops, request.label, request.mode));
      case "undo":
        return ok(editor.undo() ?? null);
      case "redo":
        return ok(editor.redo() ?? null);
      case "setCatalog":
        // The message brought new arrays, so the catalog's lookup index is built again.
        editor.rebind(bind(open.map, request.catalog));
        return ok(null);
    }
  }

  /** Whatever a rule, an op table or a map type throws becomes an answer, never a dead worker. */
  function reply(id: number, run: () => Answer): void {
    const result = tryCatch(run, (cause) =>
      gladeError("GLD-CHECK-001", { detail: { reason: "the editor threw" }, cause }),
    );
    deps.post({ id, result: result.ok ? result.value : result });
  }

  /**
   * Of the previews that wait, only the newest runs: the others are answered "superseded" at
   * once. A preview runs after the requests already waiting, so a burst of them costs one run.
   */
  function queuePreview(request: Request<"preview">): void {
    const superseded = (id: number) => deps.post({ id, result: ok({ status: "superseded" }) });
    if (request.token <= newest) return superseded(request.id);
    newest = request.token;
    if (waiting) superseded(waiting.id);
    else deps.defer(runPreview);
    waiting = request;
  }

  function runPreview(): void {
    const request = waiting;
    waiting = null;
    if (!request) return;
    reply(request.id, () =>
      open ? txAnswer(open.editor.preview(request.ops)) : refuse("no map loaded"),
    );
  }

  return {
    receive(request) {
      if (request.type === "preview") queuePreview(request);
      else reply(request.id, () => answer(request));
    },
  };
}

/** The part of a worker's own scope the editor needs. */
export interface EditorPort {
  postMessage(message: EditorReply): void;
  addEventListener(type: "message", listener: (event: { data: unknown }) => void): void;
}

/** Answer the screen's requests on a worker's messages. Call it once, in the worker. */
export function serveEditor(port: EditorPort, find: EditorHostDeps["find"]): EditorHost {
  const host = createEditorHost({
    find,
    defer: (run) => void setTimeout(run, 0),
    post(reply) {
      try {
        port.postMessage(reply);
      } catch {
        // Something in the answer can't cross to the screen: most often a thrown value, kept as
        // an error's cause. The error goes without it.
        const { result } = reply;
        const { cause: _, ...error } = result.ok
          ? refuse("the answer can't be sent").error
          : result.error;
        port.postMessage({ id: reply.id, result: err(error) });
      }
    },
  });
  port.addEventListener("message", (event) => host.receive(event.data as EditorRequest));
  return host;
}
