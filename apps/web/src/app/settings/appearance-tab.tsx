// Settings → Appearance: the theme as three picture cards, the interface size, and the switches for
// the FPS counter and the coordinates over the map and for less motion, each with its quiet line.
// Every change applies at once. The interface size waits until its slider is let go: the window
// is drawn in that size, so it would move under the pointer mid-drag.

import { CardChoice, Slider, type CardOption, type Theme } from "@glade/ui";
import { useState } from "react";
import {
  INTERFACE_SIZE_MAX,
  INTERFACE_SIZE_MIN,
  INTERFACE_SIZE_STEP,
  type Settings,
  type ThemeSetting,
} from "./settings";
import { Named, SwitchRow } from "./settings-rows";
import type { ChangeSettings } from "./use-settings";

/**
 * A small picture of the look: the tray with two cards on it, in the theme's own colours. Match
 * system is half light, half dark.
 */
function ThemePicture(props: { theme: Theme; look: ThemeSetting }) {
  const { light, dark } = props.theme;
  const ground =
    props.look === "system"
      ? `linear-gradient(90deg, ${light.ground} 50%, ${dark.ground} 50%)`
      : props.look === "dark"
        ? dark.ground
        : light.ground;
  const left = props.look === "dark" ? dark.paper : light.paper;
  const right = props.look === "light" ? light.paper : dark.paper;
  return (
    <span className="glade-settings-look" style={{ background: ground }}>
      <span className="glade-settings-look-left" style={{ background: left }} />
      <span className="glade-settings-look-right" style={{ background: right }} />
    </span>
  );
}

function themeCards(theme: Theme): CardOption<ThemeSetting>[] {
  return [
    { id: "light", label: "Light", picture: <ThemePicture theme={theme} look="light" /> },
    { id: "dark", label: "Dark", picture: <ThemePicture theme={theme} look="dark" /> },
    { id: "system", label: "Match system", picture: <ThemePicture theme={theme} look="system" /> },
  ];
}

function InterfaceSize(props: { size: number; onChange: (size: number) => void }) {
  // Where the thumb is. The size itself changes when the thumb is let go (or a key moves it).
  const [shown, setShown] = useState(props.size);
  return (
    <div className="glade-settings-row">
      <Named name="Interface size" />
      <div className="glade-settings-size">
        <span className="glade-settings-a" data-small="" aria-hidden="true">
          A
        </span>
        <Slider
          label="Interface size"
          min={INTERFACE_SIZE_MIN}
          max={INTERFACE_SIZE_MAX}
          step={INTERFACE_SIZE_STEP}
          value={shown}
          valueText={(v) => `${v} %`}
          width={180}
          onChange={setShown}
          onCommit={props.onChange}
        />
        <span className="glade-settings-a" aria-hidden="true">
          A
        </span>
        <span className="glade-settings-value">{shown} %</span>
      </div>
    </div>
  );
}

export function AppearanceTab(props: {
  settings: Settings;
  onChange: ChangeSettings;
  theme: Theme;
}) {
  const { settings, onChange } = props;
  return (
    <div className="glade-settings-rows">
      <div className="glade-settings-theme">
        <span className="glade-settings-label" aria-hidden="true">
          Theme
        </span>
        <CardChoice
          label="Theme"
          options={themeCards(props.theme)}
          value={settings.theme}
          onChange={(theme) => onChange({ theme })}
        />
      </div>
      <InterfaceSize
        size={settings.interfaceSize}
        onChange={(interfaceSize) => onChange({ interfaceSize })}
      />
      <SwitchRow
        name="Show FPS counter"
        note="The frame rate pill at the bottom of the map."
        on={settings.showFps}
        onChange={(showFps) => onChange({ showFps })}
      />
      <SwitchRow
        name="Show coordinates"
        note="Where your cursor is, next to the FPS counter."
        on={settings.showCoords}
        onChange={(showCoords) => onChange({ showCoords })}
      />
      <SwitchRow
        name="Reduce motion"
        note="Fewer animations, like the sun sliding and chips growing."
        on={settings.reduceMotion}
        onChange={(reduceMotion) => onChange({ reduceMotion })}
      />
    </div>
  );
}
