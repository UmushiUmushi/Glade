// Switch: on or off, right away (role="switch"). From the design's filter switch: a 40 × 24 track
// with a knob that slides across, the selected colour when on. A setting in a window (Settings) is
// a row: its name, a line of quiet text under it (`note`, read out as the switch's description),
// and a bigger switch at the right end (`size="lg"`, 52 × 30).

import { useId, type ReactNode } from "react";
import { Switch as AriaSwitch, type SwitchProps as AriaSwitchProps } from "react-aria-components";
import "./switch.css";

export interface SwitchProps extends Omit<AriaSwitchProps, "children" | "className" | "style"> {
  /** The visible label. Leave it out only with an aria-label. */
  children?: ReactNode;
  /** A line of quiet text under the label, saying what the setting does. */
  note?: string;
  /** The filter's switch (default) or a window's setting row's. */
  size?: "md" | "lg";
}

export function Switch({ children, note, size = "md", ...rest }: SwitchProps) {
  const id = useId();
  const named =
    note && children ? { "aria-labelledby": `${id}-name`, "aria-describedby": `${id}-note` } : {};
  return (
    <AriaSwitch
      {...named}
      {...rest}
      className={size === "lg" ? "glade-switch glade-switch-lg" : "glade-switch"}
    >
      {children &&
        (note ? (
          <span className="glade-switch-label">
            <span id={`${id}-name`}>{children}</span>
            <span id={`${id}-note`} className="glade-switch-note">
              {note}
            </span>
          </span>
        ) : (
          <span className="glade-switch-label">{children}</span>
        ))}
      <span className="glade-switch-track" aria-hidden="true">
        <span className="glade-switch-knob" />
      </span>
    </AriaSwitch>
  );
}
