// Segmented: pick one of a few choices that all stay in view (role="radiogroup"), like the theme:
// Light, Dark, Match system. One pill in the inset colour; the chosen part takes the selected
// colour and a tick, so the choice never depends on colour alone. Arrow keys move the choice.

import { Radio, RadioGroup } from "react-aria-components";
import "./segmented.css";

export interface SegmentedOption<T extends string> {
  id: T;
  label: string;
}

export interface SegmentedProps<T extends string> {
  /** Names the group for screen readers: "Theme". */
  label: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

export function Segmented<T extends string>(props: SegmentedProps<T>) {
  return (
    <RadioGroup
      className="glade-segmented"
      aria-label={props.label}
      orientation="horizontal"
      value={props.value}
      onChange={(id) => props.onChange(id as T)}
    >
      {props.options.map((o) => (
        <Radio key={o.id} value={o.id} className="glade-segmented-option">
          {({ isSelected }) => (
            <>
              {isSelected && (
                <svg viewBox="0 0 24 24" className="glade-segmented-tick" aria-hidden="true">
                  <path d="M6.5 12.5l3.8 3.8 7.2-8" />
                </svg>
              )}
              <span>{o.label}</span>
            </>
          )}
        </Radio>
      ))}
    </RadioGroup>
  );
}
