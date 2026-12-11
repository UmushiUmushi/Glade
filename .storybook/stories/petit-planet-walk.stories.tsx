// Petit Planet's Walk view: the game's own camera, close behind a plain figure, on the calibration
// lawn (a made-up copy of the lawn the game's reference shots were taken on: docs/look/README.md).
// The controls stand the figure on a tile, facing a way, at an hour, with the view zoomed in or
// out. "Shot 1" stands where reference shot 1 was taken; "Shot 2" is the same spot zoomed in, as
// shot 2 is. "Lines" shows the tiles' or the blocks' lines, lying on the ground and the cliffs. In the view, W S walk the figure, A D step sideways, Q E turn round it, and the
// wheel moves the view nearer to it or farther.

import { bound, games } from "@glade/testkit/src/games";
import { LAWN_SHOTS } from "@glade/petit-planet-profile/samples";
import look from "@glade/petit-planet-profile/look/planet.json";
import { WHEEL_ZOOM_PER_NOTCH, type MapLines, type Viewport } from "@glade/viewport";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useMemo, useState } from "react";
import { expect, fireEvent, waitFor, within } from "storybook/test";
import { glideLanded } from "./planner-steps";
import { ViewportDemo } from "./viewport-demo";

interface Props {
  /** The tile the figure stands on (world units, from the map's top left). */
  x: number;
  y: number;
  /** Which way it faces, in compass degrees: 0 north, 90 east. */
  facing: number;
  /** The zoom: how many times nearer than the game's own view (1). */
  zoom: number;
  hour: number;
  season: "spring" | "winter";
  /** The grid whose lines show: tiles ("major"), terrain blocks, or none. */
  grid?: "none" | "major" | "terrain";
  onViewport?: (vp: Viewport) => void;
}

function load() {
  const g = games["petit-planet"];
  const samples = g.maps.planet;
  if (!samples.lawn) throw new Error("Petit Planet has a calibration lawn");
  const map = bound(g.game.maps.planet, { ...samples, items: samples.lawn.items });
  return { map, doc: samples.lawn.map(), title: "Calibration lawn" };
}

function PetitPlanetWalk({ x, y, facing, zoom, hour, season, grid, onViewport }: Props) {
  const loaded = useMemo(() => load(), []);
  const lines = useMemo<MapLines>(
    () => ({ grid: !grid || grid === "none" ? null : grid, areas: "none" }),
    [grid],
  );
  const [vp, setVp] = useState<Viewport | null>(null);
  useEffect(() => vp?.stand({ x, y, facing, zoom }), [vp, x, y, facing, zoom]);
  return (
    <ViewportDemo
      {...loaded}
      view="3d"
      camera="walk"
      hour={hour}
      season={season}
      lines={lines}
      onViewport={(ready) => {
        setVp(ready);
        onViewport?.(ready);
      }}
    />
  );
}

const shot1 = LAWN_SHOTS[1];
/** The game's walk camera: how far behind the figure, and how far it looks down. */
const walk = look.world.camera?.walk ?? { distance: 0, pitch: 0 };

const meta = {
  title: "Petit Planet/Walk",
  component: PetitPlanetWalk,
  args: { ...shot1, hour: 12, season: "spring" },
  argTypes: {
    x: { control: { type: "number", step: 1 } },
    y: { control: { type: "number", step: 1 } },
    facing: { control: { type: "range", min: 0, max: 359, step: 1 } },
    zoom: { control: { type: "range", min: 0.5, max: 2, step: 0.05 } },
    hour: { control: { type: "range", min: 0, max: 24, step: 0.5 } },
    season: { control: "inline-radio", options: ["spring", "winter"] },
    grid: { control: "inline-radio", options: ["none", "major", "terrain"] },
  },
} satisfies Meta<typeof PetitPlanetWalk>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The last viewport a story made, for its play steps. */
const shown: { viewport: Viewport | null } = { viewport: null };

/**
 * Where reference shot 1 was taken: on the stone slab, facing north, the view at the game's own
 * view. The post fence runs ahead on the left, the two raised blocks stand on the right, the
 * cliffs close the view. The play step checks the figure stands on the slab's tile facing as asked,
 * with the view behind it, and that the wheel moves the view nearer and back, and leaves the
 * figure where it is.
 */
export const Shot1: Story = {
  name: "Shot 1",
  args: { onViewport: (vp) => (shown.viewport = vp) },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("img", { name: "Calibration lawn, 3D view" }),
    ).toBeVisible();
    await waitFor(() => expect(shown.viewport?.state().ready3d).toBe(true), { timeout: 60000 });
    const vp = shown.viewport;
    if (!vp) throw new Error("the viewport is ready");
    await expect(vp.figure()).toEqual(shot1);

    // The view is behind the figure, looking the way it faces and down at the game's angle.
    const cam = vp.sceneCamera();
    if (!cam) throw new Error("the 3D view is ready");
    const [dx, dy, dz] = cam.position.map((v, i) => v - cam.target[i]);
    const deg = 180 / Math.PI;
    await expect((360 - Math.atan2(dx, dz) * deg) % 360).toBeCloseTo(shot1.facing, 6);
    await expect(Math.hypot(dx, dy, dz)).toBeCloseTo(walk.distance, 6);
    await expect(Math.atan2(dy, Math.hypot(dx, dz)) * deg).toBeCloseTo(walk.pitch, 6);

    // A notch of the wheel moves the view nearer to the figure, wherever the pointer is; the
    // figure stays on its tile. A notch back puts the view where shot 1 was taken again.
    const box = within(canvasElement).getByRole("img");
    const rect = box.getBoundingClientRect();
    const notch = (deltaY: number) =>
      fireEvent.wheel(box, {
        deltaY,
        deltaMode: 1,
        clientX: rect.left + 200,
        clientY: rect.top + 150,
      });
    await notch(-3);
    await glideLanded();
    const nearer = vp.figure();
    await expect(nearer).toMatchObject({ x: shot1.x, y: shot1.y, facing: shot1.facing });
    await expect(nearer?.zoom).toBeCloseTo(WHEEL_ZOOM_PER_NOTCH, 5);
    // The game zooms its lens: the camera stays where it was.
    const still = vp.sceneCamera();
    for (const i of [0, 1, 2]) await expect(still?.position[i]).toBeCloseTo(cam.position[i], 6);
    await notch(3);
    await glideLanded();
    await expect(vp.figure()).toEqual(shot1);
  },
};

/** Shot 2: shot 1 zoomed in all the way, the posts and the lawn's leaves up close. */
export const Shot2: Story = { name: "Shot 2", args: LAWN_SHOTS[2], tags: ["!test"] };

/** Shot 3: shot 1 zoomed out all the way, the far cliffs in haze and the sky. */
export const Shot3: Story = { name: "Shot 3", args: LAWN_SHOTS[3], tags: ["!test"] };

/** Shot 1's spot with the blocks' lines on: on the ground, and up and down the raised blocks. */
export const Lines: Story = { args: { grid: "terrain" }, tags: ["!test"] };
