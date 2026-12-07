// The Settings window (docs/planner/screen.md, Settings window), laid out as the design draws it:
// the title "Settings" over a column of tabs, each with an icon (Account, Appearance, Keybindings,
// Debugging, About), and the open tab on a card to their right, its name as the heading with the
// close button at the end of that line. The page keeps which tab is open, so Settings opens where
// it was left, and View Profile in the Menu opens it on Account.

import type { Account } from "@glade/planner";
import {
  Dialog,
  DialogTitle,
  IconButton,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  type IconId,
  type Theme,
} from "@glade/ui";
import type { ReactNode } from "react";
import { AboutTab } from "./about-tab";
import { AccountTab } from "./account-tab";
import { AppearanceTab } from "./appearance-tab";
import type { BrowserLog } from "./browser-log";
import { DebuggingTab } from "./debugging-tab";
import type { Settings } from "./settings";
import type { ChangeSettings } from "./use-settings";
import "./settings-window.css";

/** Which Glade this is, for Debugging and About. */
export interface Build {
  version: string;
  commit: string;
}

export const SETTINGS_TABS = [
  { id: "account", label: "Account", icon: "user" },
  { id: "appearance", label: "Appearance", icon: "palette" },
  { id: "keybindings", label: "Keybindings", icon: "keyboard" },
  { id: "debugging", label: "Debugging", icon: "bug" },
  { id: "about", label: "About", icon: "info" },
] as const satisfies readonly { id: string; label: string; icon: IconId }[];

export type SettingsTab = (typeof SETTINGS_TABS)[number]["id"];

export interface SettingsWindowProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  /** The open tab. */
  tab: SettingsTab;
  onTab: (tab: SettingsTab) => void;
  settings: Settings;
  onChange: ChangeSettings;
  build: Build;
  /** The look the window wears: the Theme cards picture its light and dark. */
  theme: Theme;
  /** Who is logged in; null while nobody is. */
  account: Account | null;
  /** Log Out on the Account tab. Disabled while left out. */
  onLogOut?: () => void;
  /** This browser's log, for Debugging. */
  log: BrowserLog;
  /** The game whose planner this is, for About's fan-made line. */
  gameTitle: string;
  /** The Menu button, to give focus back to when the window closes. */
  returnFocus?: () => HTMLElement | null;
}

function tabBody(id: SettingsTab, props: SettingsWindowProps): ReactNode {
  switch (id) {
    case "account":
      return <AccountTab account={props.account} onLogOut={props.onLogOut} />;
    case "appearance":
      return (
        <AppearanceTab settings={props.settings} onChange={props.onChange} theme={props.theme} />
      );
    case "keybindings":
      return (
        <p className="glade-settings-note">
          Changing keys comes later. Until then, every control shows its key in its tooltip.
        </p>
      );
    case "debugging":
      return (
        <DebuggingTab
          log={props.log}
          build={props.build}
          settings={props.settings}
          onChange={props.onChange}
        />
      );
    case "about":
      return <AboutTab build={props.build} gameTitle={props.gameTitle} />;
  }
}

export function SettingsWindow(props: SettingsWindowProps) {
  return (
    <Dialog
      title="Settings"
      bare
      isOpen={props.isOpen}
      onOpenChange={props.onOpenChange}
      unitWidth={980}
      unitHeight={700}
      returnFocus={props.returnFocus}
    >
      {(close) => (
        <div className="glade-settings">
          <Tabs
            orientation="vertical"
            selected={props.tab}
            onSelectedChange={(tab) => props.onTab(tab as SettingsTab)}
          >
            <div className="glade-settings-nav">
              <DialogTitle>Settings</DialogTitle>
              <TabList aria-label="Settings">
                {SETTINGS_TABS.map((t) => (
                  <Tab key={t.id} id={t.id} icon={t.icon}>
                    {t.label}
                  </Tab>
                ))}
              </TabList>
            </div>
            {SETTINGS_TABS.map((t) => (
              <TabPanel key={t.id} id={t.id}>
                <div className="glade-settings-head">
                  <h3 className="glade-settings-heading">{t.label}</h3>
                  <IconButton
                    label="Close"
                    icon="close"
                    variant="strong"
                    size={36}
                    onPress={close}
                  />
                </div>
                {tabBody(t.id, props)}
              </TabPanel>
            ))}
          </Tabs>
        </div>
      )}
    </Dialog>
  );
}
