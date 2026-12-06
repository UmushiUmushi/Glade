// The Settings window (docs/planner/screen.md, Settings window): a dialog with its tabs down the
// left: Account, Appearance, Keybindings, Debugging, About. Appearance works; Account, Keybindings
// and Debugging say what they will hold, until accounts, key changes and the log viewer exist.

import { Button, Dialog, Tab, TabList, TabPanel, Tabs } from "@glade/ui";
import { useState } from "react";
import { AppearanceTab } from "./appearance-tab";
import type { Settings } from "./settings";
import type { ChangeSettings } from "./use-settings";
import "./settings-window.css";

/** Which Glade this is, for the About tab. */
export interface Build {
  version: string;
  commit: string;
}

export interface SettingsWindowProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  settings: Settings;
  onChange: ChangeSettings;
  build: Build;
  /** The Menu button, to give focus back to when the window closes. */
  returnFocus?: () => HTMLElement | null;
}

const SOURCE_URL = "https://github.com/UmushiUmushi/Glade";
const LICENCE_URL = `${SOURCE_URL}/blob/main/LICENSE`;

const TABS = [
  { id: "account", label: "Account" },
  { id: "appearance", label: "Appearance" },
  { id: "keybindings", label: "Keybindings" },
  { id: "debugging", label: "Debugging" },
  { id: "about", label: "About" },
] as const;

function AccountTab() {
  return (
    <div className="glade-settings-rows">
      <p>You are not logged in. Your maps stay on this device.</p>
      <p className="glade-settings-note">Log in to save, share and keep your Library.</p>
      <div>
        <Button variant="primary" icon="log-in" isDisabled>
          Log in
        </Button>
      </div>
    </div>
  );
}

function AboutTab({ build }: { build: Build }) {
  return (
    <div className="glade-settings-rows">
      <p>Glade plans maps and builds items for cosy building games.</p>
      <dl className="glade-settings-facts">
        <dt>Version</dt>
        <dd>{build.version}</dd>
        <dt>Build</dt>
        <dd>{build.commit}</dd>
      </dl>
      <p className="glade-settings-links">
        <a href={SOURCE_URL} target="_blank" rel="noreferrer">
          GitHub
        </a>
        <a href={LICENCE_URL} target="_blank" rel="noreferrer">
          Licence
        </a>
      </p>
    </div>
  );
}

function tabBody(id: (typeof TABS)[number]["id"], props: SettingsWindowProps) {
  switch (id) {
    case "account":
      return <AccountTab />;
    case "appearance":
      return <AppearanceTab settings={props.settings} onChange={props.onChange} />;
    case "keybindings":
      return (
        <p className="glade-settings-note">
          Changing keys comes later. Until then, every control shows its key in its tooltip.
        </p>
      );
    case "debugging":
      return <p className="glade-settings-note">The log viewer comes later.</p>;
    case "about":
      return <AboutTab build={props.build} />;
  }
}

export function SettingsWindow(props: SettingsWindowProps) {
  // The tab stays chosen while the page is open, so Settings opens where it was left.
  const [tab, setTab] = useState<string | number>("account");
  return (
    <Dialog
      title="Settings"
      isOpen={props.isOpen}
      onOpenChange={props.onOpenChange}
      unitWidth={720}
      returnFocus={props.returnFocus}
    >
      <div className="glade-settings">
        <Tabs orientation="vertical" selected={tab} onSelectedChange={setTab}>
          <TabList aria-label="Settings">
            {TABS.map((t) => (
              <Tab key={t.id} id={t.id}>
                {t.label}
              </Tab>
            ))}
          </TabList>
          {TABS.map((t) => (
            <TabPanel key={t.id} id={t.id}>
              <h3 className="glade-settings-heading">{t.label}</h3>
              {tabBody(t.id, props)}
            </TabPanel>
          ))}
        </Tabs>
      </div>
    </Dialog>
  );
}
