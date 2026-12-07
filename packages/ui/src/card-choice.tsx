// CardChoice: pick one of a few choices shown as pictures (role="radiogroup"), like the theme:
// Light, Dark and Match system, each a small picture of the look with its name under it. From the
// design: equal cards side by side in the inset colour; the chosen card takes the selected colour,
// the chunky shadow and a tick, so the choice never depends on colour alone. Arrow keys move the
// choice. The pictures are the caller's.

import type { ReactNode } from "react";
import { Radio, RadioGroup } from "react-aria-components";
import "./card-choice.css";

export interface CardOption<T extends string> {
  id: T;
  label: string;
  /** What the choice looks like: drawn in a box 70 px tall with round corners. */
  picture: ReactNode;
}

export interface CardChoiceProps<T extends string> {
  /** Names the group for screen readers: "Theme". */
  label: string;
  options: readonly CardOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

export function CardChoice<T extends string>(props: CardChoiceProps<T>) {
  return (
    <RadioGroup
      className="glade-card-choice"
      aria-label={props.label}
      orientation="horizontal"
      value={props.value}
      onChange={(id) => props.onChange(id as T)}
      style={{ gridTemplateColumns: `repeat(${props.options.length}, minmax(0, 1fr))` }}
    >
      {props.options.map((o) => (
        <Radio key={o.id} value={o.id} className="glade-card-choice-card">
          {({ isSelected }) => (
            <>
              <span className="glade-card-choice-picture" aria-hidden="true">
                {o.picture}
              </span>
              <span className="glade-card-choice-name">
                {isSelected && (
                  <svg viewBox="0 0 24 24" className="glade-card-choice-tick" aria-hidden="true">
                    <path d="M6.5 12.5l3.8 3.8 7.2-8" />
                  </svg>
                )}
                <span>{o.label}</span>
              </span>
            </>
          )}
        </Radio>
      ))}
    </RadioGroup>
  );
}
