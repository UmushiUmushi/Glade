// The name of the thing under the pointer, over the map (docs/planner/behaviour.md, The Pointer:
// hover names the thing a click would select). The dark pill of every tooltip, just below and
// right of where the pointer was when the thing came under it; the pointer never lands on it.

import "./thing-tip.css";

export function ThingTip(props: {
  /** "Wooden Chair". */
  text: string;
  /** Where the pointer was, in CSS px from the map's top left. */
  at: { x: number; y: number };
}) {
  return (
    <div
      role="tooltip"
      className="glade-tooltip glade-thing-tip"
      style={{ left: props.at.x, top: props.at.y }}
    >
      {props.text}
    </div>
  );
}
