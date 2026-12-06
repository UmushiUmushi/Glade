// Settings → Appearance: the theme, the interface size, the FPS counter and the coordinates over
// the map, and less motion. Every change applies at once. The interface size waits until its
// slider is let go: the window is drawn in that size, so it would move under the pointer mid-drag.

import { Segmented, Slider, Switch } from "@glade/ui";
import { useState, type ReactNode } from "react";
import {
  INTERFACE_SIZE_MAX,
  INTERFACE_SIZE_MIN,
  INTERFACE_SIZE_STEP,
  type Settings,
  type ThemeSetting,
} from "./settings";
import type { ChangeSettings } from "./use-settings";

const THEMES: { id: ThemeSetting; label: string }[] = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "system", label: "Match system" },
];

/** A setting with its name on the left and its control on the right. */
function Row(props: { name: string; note?: string; children: ReactNode }) {
  return (
    <div className="glade-settings-row">
      <div className="glade-settings-name">
        <span>{props.name}</span>
        {props.note && <span className="glade-settings-note">{props.note}</span>}
      </div>
      {props.children}
    </div>
  );
}

function InterfaceSize(props: { size: number; onChange: (size: number) => void }) {
  // Where the thumb is. The size itself changes when the thumb is let go (or a key moves it).
  const [shown, setShown] = useState(props.size);
  return (
    <Row name="Interface size" note={`${shown} %`}>
      <Slider
        label="Interface size"
        min={INTERFACE_SIZE_MIN}
        max={INTERFACE_SIZE_MAX}
        step={INTERFACE_SIZE_STEP}
        value={shown}
        valueText={(v) => `${v} %`}
        stops={[`${INTERFACE_SIZE_MIN} %`, "100 %", `${INTERFACE_SIZE_MAX} %`]}
        width={220}
        onChange={setShown}
        onCommit={props.onChange}
      />
    </Row>
  );
}

export function AppearanceTab(props: { settings: Settings; onChange: ChangeSettings }) {
  const { settings, onChange } = props;
  return (
    <div className="glade-settings-rows">
      <Row name="Theme">
        <Segmented
          label="Theme"
          options={THEMES}
          value={settings.theme}
          onChange={(theme) => onChange({ theme })}
        />
      </Row>
      <InterfaceSize
        size={settings.interfaceSize}
        onChange={(interfaceSize) => onChange({ interfaceSize })}
      />
      <Switch isSelected={settings.showFps} onChange={(showFps) => onChange({ showFps })}>
        Show FPS counter
      </Switch>
      <Switch isSelected={settings.showCoords} onChange={(showCoords) => onChange({ showCoords })}>
        Show coordinates
      </Switch>
      <Switch
        isSelected={settings.reduceMotion}
        onChange={(reduceMotion) => onChange({ reduceMotion })}
      >
        Reduce motion
      </Switch>
    </div>
  );
}
