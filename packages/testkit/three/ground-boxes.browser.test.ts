// Where a paint tool's cells show in 3D, in a real browser (the `browser` test project): the
// island in Iso and in Walk (the world bent), and MapScene.groundBoxes putting a tile on the
// canvas at the ground under its middle. The pointer reads the same tile back there (pickAt), so
// the outline a paint tool draws is round the tiles a press would change.

import { bind } from "@glade/core";
import { petitPlanet } from "@glade/petit-planet-profile";
import { islandCatalog } from "@glade/petit-planet-profile/samples";
import { resolveLook } from "@glade/render";
import { MapScene } from "@glade/three";
import { Vector3 } from "three";
import { afterEach, describe, expect, it } from "vitest";

const island = bind(petitPlanet.maps.planet, islandCatalog);
const W = 400;
const H = 300;

let scene: MapScene | null = null;
afterEach(() => {
  scene?.stage.renderer.dispose();
  scene = null;
});

/** The new island's scene, close in on the lawn round tile (80, 72), in Iso or in Walk. */
function sceneAt(walk: boolean): MapScene {
  const s = new MapScene(document.createElement("canvas"));
  scene = s;
  s.stage.resize(W, H);
  s.setMap(island);
  s.setDoc(island.newDoc("Painting", {}, new Date("2026-12-10T00:00:00Z")));
  s.setLook(resolveLook(island.style.defaults), { flat: false, curvature: true });
  const k = s.scale;
  if (walk) s.stage.standAt(80 * k, 76 * k, 0);
  else {
    s.stage.frame("iso", s.stage.world);
    for (let i = 0; i < 3; i++) s.stage.zoomAt(0.4, new Vector3(80 * k, 0, 72 * k));
  }
  s.stage.tick(0);
  return s;
}

describe("a paint tool's cells in 3D", () => {
  for (const walk of [false, true]) {
    it(`show where the pointer reads the same tile back, in ${walk ? "Walk" : "Iso"}`, () => {
      const s = sceneAt(walk);
      const tile = { x: 80, y: 72, w: 1, h: 1 };
      const [quad] = s.groundBoxes([tile]);
      expect(quad).not.toBeNull();
      const q = quad!;
      // A tile on screen has some size, and its middle (the corners' mean) is on that tile.
      const mid = { x: (q[0] + q[2] + q[4] + q[6]) / 4, y: (q[1] + q[3] + q[5] + q[7]) / 4 };
      expect(Math.hypot(q[2] - q[0], q[3] - q[1])).toBeGreaterThan(4);
      const back = s.pickAt(mid.x, mid.y);
      expect(back).not.toBeNull();
      expect(Math.floor(back!.x)).toBe(80);
      expect(Math.floor(back!.y)).toBe(72);
      // Each corner, a little way in, is on the same tile too.
      for (let i = 0; i < 4; i++) {
        const at = {
          x: q[2 * i] + (mid.x - q[2 * i]) * 0.2,
          y: q[2 * i + 1] + (mid.y - q[2 * i + 1]) * 0.2,
        };
        const p = s.pickAt(at.x, at.y)!;
        expect([Math.floor(p.x), Math.floor(p.y)]).toEqual([80, 72]);
      }
    });
  }

  it("is null for a tile behind the camera", () => {
    const s = sceneAt(true);
    // The figure faces north from (80, 76): a tile far south of it is behind the camera.
    expect(s.groundBoxes([{ x: 80, y: 120, w: 1, h: 1 }])).toEqual([null]);
  });
});
