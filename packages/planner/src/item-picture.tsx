// An item card's picture, drawn from the item's model on a 2D canvas (paintModel, @glade/render):
// as the Iso view sees it, lit from above, on a soft shadow. Each picture is painted once per size
// and kept while the page is open, so a card that shows again (another tab, the same item in a
// search) draws at once. Painting waits its turn: a few pictures each frame, so a drawer of many
// cards opens without holding the page up. A card that is hidden (the phone's sheet closed) draws
// when it shows.

import { modelMesh, paintModel, type Model } from "@glade/render";
import { useEffect, useRef } from "react";
import type { DrawerItem } from "./drawer-items";

/** Painted pictures, by model, then by size and block height. */
const painted = new WeakMap<Model, Map<string, HTMLCanvasElement>>();

/** The model's picture, `width` by `height` pixels: painted now, or the one painted before. */
function pictureOf(picture: NonNullable<DrawerItem["picture"]>, width: number, height: number) {
  const { model, blockSize = 1 } = picture;
  let sizes = painted.get(model);
  if (!sizes) painted.set(model, (sizes = new Map()));
  const key = `${width}x${height}@${blockSize}`;
  let canvas = sizes.get(key);
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (ctx) paintModel(ctx, modelMesh(model, { blockSize }), width, height);
    sizes.set(key, canvas);
  }
  return canvas;
}

/** How long each frame may spend painting pictures, in milliseconds. */
const FRAME_BUDGET_MS = 8;

const waiting: (() => void)[] = [];
let planned = false;

/** Paints the pictures waiting, until this frame's budget is spent; the rest wait for the next. */
function paintSome() {
  const start = performance.now();
  for (let job = waiting.shift(); job; job = waiting.shift()) {
    job();
    if (performance.now() - start >= FRAME_BUDGET_MS) break;
  }
  planned = waiting.length > 0;
  if (planned) requestAnimationFrame(paintSome);
}

function whenThereIsTime(job: () => void) {
  waiting.push(job);
  if (planned) return;
  planned = true;
  requestAnimationFrame(paintSome);
}

/**
 * The picture on a card: a canvas the card's tile sizes. It has `data-drawn` once the model is on
 * it. Screen readers skip it: the card's name says what it is.
 */
export function ItemPicture({ picture }: { picture: DrawerItem["picture"] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !picture) return;
    let live = true;
    let drawnAt = "";
    const draw = () => {
      if (!live) return;
      const box = canvas.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      const [width, height] = [Math.round(box.width * ratio), Math.round(box.height * ratio)];
      const size = `${width}x${height}`;
      // Hidden (no size), or drawn at this size already.
      if (!width || !height || size === drawnAt) return;
      drawnAt = size;
      canvas.width = width;
      canvas.height = height;
      canvas.getContext("2d")?.drawImage(pictureOf(picture, width, height), 0, 0);
      canvas.setAttribute("data-drawn", "");
    };
    // Drawn when it first has a size, and again when its size changes.
    const sizes = new ResizeObserver(() => whenThereIsTime(draw));
    sizes.observe(canvas);
    return () => {
      live = false;
      sizes.disconnect();
    };
  }, [picture]);
  return <canvas ref={ref} className="glade-card-picture" aria-hidden="true" />;
}
