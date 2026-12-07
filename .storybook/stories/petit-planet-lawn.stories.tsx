// Petit Planet's lawn from Iso (docs/look/README.md, Quality first): the real-size island seen from
// high up, with about as much of it in view as reference 15. "From Iso" is the lawn as it is drawn
// now: one even green with a few brighter areas, a small soft shadow under each thing, sharp all
// over. "Lightness" is the sheet a person picks the lawn's lightness from: the same view at three
// levels (land.lightness in the game's look), from Glade's open lawn before Look 2.5 to reference
// 15's.

import type { Doc } from "@glade/core";
import { mergeStyle } from "@glade/render";
import { bound, games, type Shown } from "@glade/testkit/src/games";
import { MapViewport, type Viewport } from "@glade/viewport";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useMemo, useState } from "react";

/** The lightness levels on the sheet: today's open lawn, between, and reference 15's. */
export const LIGHTNESS = [
  { level: 0, name: "1. Today's lightness" },
  { level: 0.2, name: "2. Between (drawn now)" },
  { level: 0.41, name: "3. Reference 15's lightness" },
] as const;

/** Where the views look: lawn, trees and a terrace of the island, about 30 tiles across. */
const SPOT = { x: 50, y: 62, facing: 0 };
/** Zoom steps out from the Walk view's distance there (25 % each). */
const STEPS_OUT = 3;

const g = games["petit-planet"];
const def = g.game.maps.planet;
const samples = g.maps.planet;
const large = (() => {
  if (!samples.large) throw new Error("Petit Planet has a real-size island");
  return samples.large;
})();

/** The island, its look's lawn at `lightness` when given. */
function load(lightness?: number): { map: Shown; doc: Doc } {
  const map = bound(def, { ...samples, items: large.items });
  if (lightness === undefined) return { map, doc: large.map() };
  const defaults = mergeStyle(map.style.defaults, {
    shared: { terrain: { land: { lightness } } },
  });
  return { map: { ...map, style: { ...map.style, defaults } }, doc: large.map() };
}

interface ViewProps {
  lightness?: number;
  label: string;
  width: number;
  height: number;
  hour: number;
}

/** One Iso view of the island on SPOT, once its 3D is ready. */
function IsoView({ lightness, label, width, height, hour }: ViewProps) {
  const loaded = useMemo(() => load(lightness), [lightness]);
  const [vp, setVp] = useState<Viewport | null>(null);
  const environment = useMemo(() => ({ hour, season: "spring" }), [hour]);
  useEffect(() => {
    if (!vp) return;
    let framed = false;
    const id = setInterval(() => {
      if (framed || !vp.state().ready3d) return;
      framed = true;
      clearInterval(id);
      vp.stand(SPOT);
      vp.setCamera("iso");
      for (let i = 0; i < STEPS_OUT; i++) vp.zoomStep(-1);
    }, 100);
    return () => clearInterval(id);
  }, [vp]);
  return (
    <figure style={{ margin: 0, display: "grid", gap: 6 }}>
      <div style={{ position: "relative", width, height, borderRadius: 16, overflow: "hidden" }}>
        <MapViewport
          map={loaded.map}
          doc={loaded.doc}
          view="3d"
          camera="iso"
          environment={environment}
          label={`Island, 3D view, ${label}`}
          onReady={setVp}
        />
      </div>
      <figcaption style={{ font: "14px sans-serif" }}>{label}</figcaption>
    </figure>
  );
}

interface Props {
  sheet: boolean;
  hour: number;
}

function PetitPlanetLawn({ sheet, hour }: Props) {
  if (!sheet) return <IsoView label="From Iso" width={900} height={560} hour={hour} />;
  return (
    <div style={{ display: "flex", gap: 12 }}>
      {LIGHTNESS.map(({ level, name }) => (
        <IsoView key={level} lightness={level} label={name} width={420} height={420} hour={hour} />
      ))}
    </div>
  );
}

const meta = {
  title: "Petit Planet/Lawn",
  component: PetitPlanetLawn,
  args: { sheet: false, hour: 12 },
  argTypes: { hour: { control: { type: "range", min: 0, max: 24, step: 0.5 } } },
  // The test browser draws 3D in software, far slower than a GPU: look at these in Storybook.
  tags: ["!test"],
} satisfies Meta<typeof PetitPlanetLawn>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The open lawn from Iso at noon: one even green, small soft shadows, nothing blurred. */
export const FromIso: Story = { name: "From Iso" };

/** The sheet: the same view at three levels of lightness, to pick one. */
export const Lightness: Story = { args: { sheet: true } };
