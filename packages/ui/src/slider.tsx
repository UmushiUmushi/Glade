// Slider: a value along a track, like the time of day. As in the design it is the browser's own
// range input (keyboard and screen readers work as people expect), in the text colour, with
// optional labels for its stops underneath.

import { useEffect, useId, useRef, type KeyboardEvent } from "react";
import "./slider.css";

export interface SliderProps {
  /** Names the slider for screen readers: "Time of day". */
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  /** What the value means, read out instead of the number: "Day, 12:00". */
  valueText?: (value: number) => string;
  /** Labels shown under the track, evenly spaced from min to max: Dawn, Day, Dusk, Night. */
  stops?: string[];
  /** The stop label to show as the current one (bold, in the text colour). */
  currentStop?: number;
  /** Track width in interface pixels. */
  width?: number;
  /** Keys of its own (call preventDefault to stop the browser's step). */
  onKeyDown?: (e: KeyboardEvent<HTMLInputElement>) => void;
  /**
   * The value the user settled on: called when a drag is let go, and on each key step. For a value
   * that should not be applied while the thumb is still moving (one that resizes the slider).
   */
  onCommit?: (value: number) => void;
}

/** Calls `onCommit` on the input's own "change" event, which browsers send when a drag ends. */
function useCommit(onCommit: SliderProps["onCommit"]) {
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef(onCommit);
  useEffect(() => {
    latest.current = onCommit;
  });
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    const commit = () => latest.current?.(Number(el.value));
    el.addEventListener("change", commit);
    return () => el.removeEventListener("change", commit);
  }, []);
  return input;
}

export function Slider(props: SliderProps) {
  const id = useId();
  const input = useCommit(props.onCommit);
  return (
    <div className="glade-slider" style={{ width: `calc(${props.width ?? 184} * var(--u))` }}>
      <input
        ref={input}
        id={id}
        type="range"
        min={props.min}
        max={props.max}
        step={props.step ?? 1}
        value={props.value}
        aria-label={props.label}
        aria-valuetext={props.valueText?.(props.value)}
        onChange={(e) => props.onChange(Number(e.currentTarget.value))}
        onKeyDown={props.onKeyDown}
      />
      {props.stops && (
        <div className="glade-slider-stops" aria-hidden="true">
          {props.stops.map((stop, i) => (
            <span key={stop} data-current={i === props.currentStop ? "" : undefined}>
              {stop}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
