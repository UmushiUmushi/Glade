// The side panel's Tools: the Camera, then the Pointer, each with its key, and no word a person
// reads or hears says "Hand".

import { describe, expect, it } from "vitest";
import { MODE_DEFS, SELECT_TOOL_DEFS, TOOL_DEFS } from "../src/side-panel";

describe("the tools every mode has", () => {
  it("are the Camera (the hand icon), then the Pointer, each with its key", () => {
    expect(TOOL_DEFS.map((t) => [t.id, t.label, t.icon, t.shortcut])).toEqual([
      ["hand", "Camera", "grab", "H"],
      ["pointer", "Pointer", "pointer", "V"],
    ]);
  });

  it("never say Hand, in a name or a tooltip", () => {
    for (const t of [...TOOL_DEFS, ...SELECT_TOOL_DEFS, ...MODE_DEFS]) {
      expect(`${t.label} ${t.tip ?? ""}`).not.toMatch(/\bhand\b/i);
    }
  });
});
