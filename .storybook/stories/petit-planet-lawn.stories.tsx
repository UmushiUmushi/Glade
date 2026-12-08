// Petit Planet's lawn (docs/look/README.md, The lawn's two greens): "From Iso" is the real-size
// island seen from high up, with about as much of it in view as reference 15, at an hour. Two
// sheets settle the lawn's open numbers, each the same view side by side with one number changed
// (in the game's look): "Tint" from the spot of reference shot 3 (Walk, on the calibration lawn),
// the near tint's colour; "Pattern" from high up behind the figure, as reference shot 4, the size
// of the pattern that mixes the lawn's two greens, in spring's greens and in summer's (far apart,
// as on shot 4's lawn, so the areas show).

import type { Doc } from "@glade/core";
import look from "@glade/petit-planet-profile/look/planet.json";
import { LAWN_SHOTS } from "@glade/petit-planet-profile/samples";
import { mergeStyle } from "@glade/render";
import { bound, games, type Shown } from "@glade/testkit/src/games";
import { MapViewport, type Viewport } from "@glade/viewport";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useMemo, useState } from "react";

/** The near tints on the Tint sheet: fainter, the one drawn now (measured on shot 3), deeper. */
const TINTS = [
  { tint: "#cad7c0", name: "1. Fainter" },
  { tint: "#adc29e", name: "2. Now (measured on shot 3)" },
  { tint: "#8caa77", name: "3. Deeper" },
] as const;

/** The pattern sizes on the Pattern sheet: areas and wisps across, in tiles. */
const PATTERNS = [
  { size: 4, wisps: 1, name: "A. Areas 4 tiles, wisps 1" },
  { size: 8, wisps: 2, name: "B. Areas 8 tiles, wisps 2 (now)" },
  { size: 12, wisps: 3, name: "C. Areas 12 tiles, wisps 3" },
] as const;

/** Where the island views look: lawn, trees and a terrace of the island, about 30 tiles across. */
const SPOT = { x: 50, y: 62, facing: 0 };
/** Zoom steps out from the Walk view's distance there (25 % each). */
const STEPS_OUT = 3;

const g = games["petit-planet"];
const def = g.game.maps.planet;
const samples = g.maps.planet;

/** The map a view shows: the real-size island, or the calibration lawn of the reference shots. */
type Where = "island" | "lawn";

/** The map and its look with `patch` merged over the look's shared values. */
function load(where: Where, patch?: unknown): { map: Shown; doc: Doc } {
  const sample = where === "island" ? samples.large : samples.lawn;
  if (!sample) throw new Error(`Petit Planet has its ${where}`);
  const map = bound(def, { ...samples, items: sample.items });
  if (!patch) return { map, doc: sample.map() };
  const defaults = mergeStyle(map.style.defaults, { shared: patch });
  return { map: { ...map, style: { ...map.style, defaults } }, doc: sample.map() };
}

/** The look's shared values with the near tint, or the pattern and the lawn's greens, changed. */
const tinted = (tint: string) => ({ terrain: { land: { near: { tint } } } });
const patterned = (size: number, wisps: number, season: "spring" | "summer") => ({
  terrain: {
    land: {
      lawn: {
        pattern: { size, wisps },
        greens: { spring: look.shared.terrain.land.lawn.greens[season] },
      },
    },
  },
});

interface ViewProps {
  where: Where;
  /** "island": Iso on SPOT; "shot3": Walk where shot 3 was taken; "shot4": Iso over the figure. */
  frame: "island" | "shot3" | "shot4";
  patch?: unknown;
  label: string;
  width: number;
  height: number;
  hour: number;
}

/** One view, framed once its 3D is ready. */
function View({ where, frame, patch, label, width, height, hour }: ViewProps) {
  const loaded = useMemo(() => load(where, patch), [where, patch]);
  const [vp, setVp] = useState<Viewport | null>(null);
  const environment = useMemo(() => ({ hour, season: "spring" }), [hour]);
  useEffect(() => {
    if (!vp) return;
    let framed = false;
    const id = setInterval(() => {
      if (framed || !vp.state().ready3d) return;
      framed = true;
      clearInterval(id);
      if (frame === "shot3") {
        vp.stand(LAWN_SHOTS[3]);
        return;
      }
      vp.stand(frame === "island" ? SPOT : LAWN_SHOTS[1]);
      vp.setCamera("iso");
      for (let i = 0; i < STEPS_OUT; i++) vp.zoomStep(-1);
    }, 100);
    return () => clearInterval(id);
  }, [vp, frame]);
  return (
    <figure style={{ margin: 0, display: "grid", gap: 6 }}>
      <div style={{ position: "relative", width, height, borderRadius: 16, overflow: "hidden" }}>
        <MapViewport
          map={loaded.map}
          doc={loaded.doc}
          view="3d"
          camera={frame === "shot3" ? "walk" : "iso"}
          environment={environment}
          label={`${where === "island" ? "Island" : "Calibration lawn"}, 3D view, ${label}`}
          onReady={setVp}
        />
      </div>
      <figcaption style={{ font: "14px sans-serif" }}>{label}</figcaption>
    </figure>
  );
}

interface Props {
  sheet: "none" | "tint" | "pattern";
  hour: number;
}

function PetitPlanetLawn({ sheet, hour }: Props) {
  const tints = useMemo(() => TINTS.map((t) => ({ ...t, patch: tinted(t.tint) })), []);
  const patterns = useMemo(
    () =>
      (["spring", "summer"] as const).map((season) =>
        PATTERNS.map((p) => ({ ...p, season, patch: patterned(p.size, p.wisps, season) })),
      ),
    [],
  );
  if (sheet === "tint") {
    return (
      <div style={{ display: "flex", gap: 12 }}>
        {tints.map(({ name, patch }) => (
          <View
            key={name}
            where="lawn"
            frame="shot3"
            patch={patch}
            label={name}
            width={448}
            height={210}
            hour={hour}
          />
        ))}
      </div>
    );
  }
  if (sheet === "pattern") {
    return (
      <div style={{ display: "grid", gap: 12 }}>
        {patterns.map((row) => (
          <div key={row[0].season} style={{ display: "flex", gap: 12 }}>
            {row.map(({ name, season, patch }) => (
              <View
                key={name}
                where="lawn"
                frame="shot4"
                patch={patch}
                label={`${name}, ${season === "spring" ? "spring's greens" : "summer's greens"}`}
                width={448}
                height={210}
                hour={hour}
              />
            ))}
          </div>
        ))}
      </div>
    );
  }
  return (
    <View where="island" frame="island" label="From Iso" width={900} height={560} hour={hour} />
  );
}

const meta = {
  title: "Petit Planet/Lawn",
  component: PetitPlanetLawn,
  args: { sheet: "none", hour: 12 },
  argTypes: {
    sheet: { control: "inline-radio", options: ["none", "tint", "pattern"] },
    hour: { control: { type: "range", min: 0, max: 24, step: 0.5 } },
  },
  // The test browser draws 3D in software, far slower than a GPU: look at these in Storybook.
  tags: ["!test"],
} satisfies Meta<typeof PetitPlanetLawn>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The open lawn from Iso at noon: the game's spring green, calm, small soft shadows. */
export const FromIso: Story = { name: "From Iso" };

/** The near tint, from the spot of reference shot 3: three tints side by side, to pick one. */
export const Tint: Story = { args: { sheet: "tint" } };

/**
 * The pattern's size, from high up behind the figure as reference shot 4: three sizes, in spring's
 * greens and in summer's, to pick one.
 */
export const Pattern: Story = { args: { sheet: "pattern" } };
