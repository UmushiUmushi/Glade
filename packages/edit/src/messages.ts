// What the screen and the editor worker say to each other (docs/edit/README.md, The editor
// worker). The screen asks with a request and its id; the worker answers once, with that id and a
// result. Everything here crosses between threads, so it is plain data: no functions, no map
// types. An answer never carries the whole map after a change: it carries the patch, and the
// screen's copy follows with `applyPatch`.

import type { Box, Catalog, Doc, Violation } from "@glade/core";
import type { GladeError, Result } from "@glade/errors";
import type { Stepped } from "./editor";
import type { Patch } from "./patch";
import type { Op, TxMode, TxResult } from "./transaction";

/**
 * The map to load: a new, empty one of a map type, a map that exists (the screen's copy), or a
 * map file of a map type (the one kept on this device), which the worker reads.
 */
export type MapSource =
  | { kind: "new"; game: string; map: string; name: string }
  | { kind: "doc"; doc: Doc }
  | { kind: "file"; game: string; map: string; text: string };

export interface EditorAsks {
  /** Load a map and bind the catalog. Undo history starts again. */
  load: { source: MapSource; catalog: Catalog };
  /** Run ops as one transaction: one undo step when it commits. */
  transact: { ops: readonly Op[]; label: string; mode?: TxMode };
  /** A dry run of ops. A preview with a newer token takes an older one's place. */
  preview: { ops: readonly Op[]; token: number };
  undo: object;
  redo: object;
  /** Packs were loaded: bind the map type again. Undo history is kept. */
  setCatalog: { catalog: Catalog };
  /** Are you there? */
  ping: object;
}

/** A transaction's result without the map. */
export interface TxAnswer {
  status: TxResult["status"];
  patch: Patch;
  violations: Violation[];
  added: Violation[];
  region: Box | null;
  leftOut: Violation[];
}

/** A preview's answer, or word that a newer preview took its place. */
export type PreviewAnswer = TxAnswer | { status: "superseded" };

export interface EditorAnswers {
  /** The map, when the worker made it (a new one) or read it (a file); none for the copy. */
  load: { doc?: Doc };
  transact: TxAnswer;
  preview: PreviewAnswer;
  /** The patch to apply to the copy, or null when there was nothing to undo. */
  undo: Stepped | null;
  redo: Stepped | null;
  setCatalog: null;
  ping: null;
}

export type EditorAsk = keyof EditorAsks;

export type EditorRequest = {
  [K in EditorAsk]: { id: number; type: K } & EditorAsks[K];
}[EditorAsk];

export interface EditorReply {
  /** The request this answers. */
  id: number;
  result: Result<EditorAnswers[EditorAsk], GladeError>;
}
