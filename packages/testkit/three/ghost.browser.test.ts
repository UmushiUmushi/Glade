// The copy placing or a drag carries (the ghost) in the 3D scene, as the graphics card builds it,
// in a real browser (the `browser` test project): MapScene builds each thing alone with the map's
// own 3D formula (Render3D.buildThing), with the overlays; none for null, for a layer the map
// can't build one thing of, or for a map without the hook; and it follows the document shown.

import { resolveLook } from "@glade/render";
import { MapScene } from "@glade/three";
import { describe, expect, it } from "vitest";
import { bound, games } from "../src/games";

const entry = games["petit-planet"];
const def = entry.game.maps.planet;
const samples = entry.maps.planet;
const map = bound(def, samples);
/** The first sample item that stands on the island's items layer. */
const itemType = samples.items.find((i) => i.kind === "item")?.type ?? "";

function sceneOf() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const scene = new MapScene(canvas);
  scene.stage.resize(64, 64);
  scene.setMap(map);
  scene.setDoc(def.newDoc("Island"));
  scene.setLook(resolveLook(map.style.defaults), { flat: false, curvature: true });
  return scene;
}

const thing = { id: "\u0000ghost", type: itemType, mx: 120, my: 100, rot: 0 };

describe("the copy placing carries, in 3D", () => {
  it("is the item built alone, white or tinted, and gone with null", () => {
    const scene = sceneOf();
    try {
      expect(itemType).not.toBe("");
      expect(scene.ghostParts()).toBe(0);
      scene.setGhost({ things: [{ layer: "items", thing }], tint: "#ffffff" });
      const parts = scene.ghostParts();
      expect(parts).toBeGreaterThan(0);
      scene.setGhost({ things: [{ layer: "items", thing }], tint: "#d1352b" });
      expect(scene.ghostParts()).toBe(parts);
      scene.setGhost(null);
      expect(scene.ghostParts()).toBe(0);
    } finally {
      scene.stage.renderer.dispose();
    }
  });

  it("is every thing a drag carries, built alone", () => {
    const scene = sceneOf();
    try {
      scene.setGhost({ things: [{ layer: "items", thing }], tint: "#ffffff" });
      const one = scene.ghostParts();
      const other = { ...thing, id: "\u0000ghost-2", mx: 124 };
      scene.setGhost({
        things: [
          { layer: "items", thing },
          { layer: "items", thing: other },
        ],
        tint: "#ffffff",
      });
      expect(scene.ghostParts()).toBe(2 * one);
    } finally {
      scene.stage.renderer.dispose();
    }
  });

  it("shows nothing for a layer the map can't build one thing of", () => {
    const scene = sceneOf();
    try {
      scene.setGhost({ things: [{ layer: "terrain", thing }], tint: "#ffffff" });
      expect(scene.ghostParts()).toBe(0);
    } finally {
      scene.stage.renderer.dispose();
    }
  });

  it("is built again with the document shown", () => {
    const scene = sceneOf();
    try {
      scene.setGhost({ things: [{ layer: "items", thing }], tint: "#ffffff" });
      const parts = scene.ghostParts();
      scene.setDoc(def.newDoc("Island again"));
      expect(scene.ghostParts()).toBe(parts);
    } finally {
      scene.stage.renderer.dispose();
    }
  });
  // Each test builds the whole island, twice in the last: seconds on a laptop, more than 30 s on
  // CI's software 3D with coverage on.
}, 120_000);
