// The palette (docs/planner/screen.md, Paths mode): the first panel of a mode that paints with one
// of a few kinds of surface, each a swatch that reads as the surface itself, with its name on one
// line under it (cut with "…"; the whole name in the hover tip), four to a row. One swatch is
// always picked, in the selected colour. A click picks another; so do the arrow keys once the
// palette has the keyboard (reached by Tab). It is one radio group: Tab enters it at the picked
// swatch and the next Tab leaves it. The pictures are the game's, as data: a colour and a few
// shapes on a square sheet.

import { Radio, RadioGroup } from "react-aria-components";
import "./palette.css";

/** A shape on a swatch's sheet, in the sheet's units (x right, y down). */
export type SwatchShape =
  | {
      /** x, y, width, height. */
      rect: readonly [number, number, number, number];
      /** The corners' radius. */
      round?: number;
      color: string;
      opacity?: number;
    }
  | { circle: readonly [number, number, number]; color: string; opacity?: number };

/** What a swatch shows: a square sheet `size` units across, in `color`, with shapes over it. */
export interface SwatchPicture {
  color: string;
  size: number;
  shapes: readonly SwatchShape[];
}

/** One choice in the palette: its id (a catalog type), its name, and its picture. */
export interface Swatch {
  id: string;
  name: string;
  picture: SwatchPicture;
}

/** The swatch picked: the one named `picked`, else the first (one is always picked). */
export function pickedSwatch(
  swatches: readonly Swatch[],
  picked: string | undefined,
): Swatch | undefined {
  return swatches.find((s) => s.id === picked) ?? swatches[0];
}

/** A swatch's picture, filling its tile. */
export function SwatchSheet(props: { picture: SwatchPicture }) {
  const { color, size, shapes } = props.picture;
  return (
    <svg
      className="glade-swatch-sheet"
      viewBox={`0 0 ${size} ${size}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <rect width={size} height={size} fill={color} />
      {shapes.map((s, i) =>
        "rect" in s ? (
          <rect
            key={i}
            x={s.rect[0]}
            y={s.rect[1]}
            width={s.rect[2]}
            height={s.rect[3]}
            rx={s.round}
            fill={s.color}
            opacity={s.opacity}
          />
        ) : (
          <circle
            key={i}
            cx={s.circle[0]}
            cy={s.circle[1]}
            r={s.circle[2]}
            fill={s.color}
            opacity={s.opacity}
          />
        ),
      )}
    </svg>
  );
}

export interface PaletteProps {
  /** Names the group for screen readers: "Path patterns". */
  label: string;
  swatches: readonly Swatch[];
  /** The picked swatch's id; the first when it names none of them. */
  value: string | undefined;
  onChange: (id: string) => void;
}

export function Palette(props: PaletteProps) {
  const picked = pickedSwatch(props.swatches, props.value);
  return (
    <RadioGroup
      className="glade-palette"
      aria-label={props.label}
      orientation="horizontal"
      value={picked?.id ?? null}
      onChange={props.onChange}
    >
      {props.swatches.map((s) => (
        <Radio key={s.id} value={s.id} className="glade-swatch" aria-label={s.name}>
          <span className="glade-swatch-body" title={s.name} aria-hidden="true">
            <span className="glade-swatch-tile">
              <SwatchSheet picture={s.picture} />
            </span>
            <span className="glade-swatch-name">{s.name}</span>
          </span>
        </Radio>
      ))}
    </RadioGroup>
  );
}
