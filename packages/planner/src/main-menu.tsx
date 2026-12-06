// The Menu (docs/planner/screen.md, Menu): the round dark button in the panel's header and on the
// rail, and the panel it opens, in three parts. The app row: Home, Settings, Guide, Report an
// issue. Account: Log in and the Library. Map: the map's name, then New, Save As and Share. Home
// and Settings work; the rest wait for accounts, saving and the guide, and are disabled until then.

import { Button, Icon, IconButton, type IconId } from "@glade/ui";
import { useId, useState, type ReactNode, type RefObject } from "react";
import {
  Button as AriaButton,
  Dialog,
  DialogTrigger,
  Popover,
  Toolbar,
} from "react-aria-components";
import "./main-menu.css";

export interface MainMenuProps {
  /** The open map's name. */
  mapName: string;
  /** Where the menu opens: under the button (the panel) or beside it (the rail). */
  placement?: "bottom start" | "end top";
  onHome: () => void;
  onSettings: () => void;
  /**
   * Set to the element round the Menu button, so a window opened from the menu (Settings) can give
   * focus back to the button when it closes.
   */
  anchor?: RefObject<HTMLSpanElement | null>;
}

/** One of the app row's round buttons, with its name under it. */
function AppButton(props: {
  icon: IconId;
  children: string;
  onPress?: () => void;
  autoFocus?: boolean;
}) {
  return (
    <AriaButton
      className="glade-main-menu-app"
      onPress={props.onPress}
      isDisabled={!props.onPress}
      autoFocus={props.autoFocus}
    >
      <span className="glade-main-menu-disc">
        <Icon id={props.icon} size={22} strokeWidth={2.6} />
      </span>
      <span>{props.children}</span>
    </AriaButton>
  );
}

/** A part of the menu under the app row: a dotted line, a small capital heading, its contents. */
function MenuPart(props: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className="glade-main-menu-part" aria-labelledby={id}>
      <h2 id={id} className="glade-main-menu-heading">
        {props.title}
      </h2>
      {props.children}
    </section>
  );
}

/** One of the Map part's three tiles. They arrive with saving and sharing. */
function MapTile(props: { icon: IconId; children: string }) {
  return (
    <AriaButton className="glade-main-menu-tile" isDisabled>
      <Icon id={props.icon} size={22} strokeWidth={2.6} />
      <span>{props.children}</span>
    </AriaButton>
  );
}

/** The menu's three parts. `close` shuts the menu before Home or Settings does its work. */
function MenuParts(props: {
  mapName: string;
  onHome: () => void;
  onSettings: () => void;
  close: () => void;
}) {
  const go = (run: () => void) => () => {
    props.close();
    run();
  };
  return (
    <>
      <Toolbar aria-label="Glade" className="glade-main-menu-apps">
        <AppButton icon="home" onPress={go(props.onHome)} autoFocus>
          Home
        </AppButton>
        <AppButton icon="settings" onPress={go(props.onSettings)}>
          Settings
        </AppButton>
        <AppButton icon="book">Guide</AppButton>
        <AppButton icon="report">Report an issue</AppButton>
      </Toolbar>
      <MenuPart title="Account">
        <p className="glade-main-menu-note">Log in to save, share and keep your Library.</p>
        <div className="glade-main-menu-row">
          <Button variant="primary" icon="log-in" isDisabled>
            Log in
          </Button>
          <Button icon="library" isDisabled>
            Library
          </Button>
        </div>
      </MenuPart>
      <MenuPart title="Map">
        <p className="glade-main-menu-map">{props.mapName}</p>
        <div className="glade-main-menu-tiles">
          <MapTile icon="new-file">New</MapTile>
          <MapTile icon="copy">Save As</MapTile>
          <MapTile icon="link">Share</MapTile>
        </div>
      </MenuPart>
    </>
  );
}

export function MainMenu({ mapName, placement, onHome, onSettings, anchor }: MainMenuProps) {
  const [open, setOpen] = useState(false);
  return (
    <span ref={anchor} className="glade-main-menu-anchor">
      <DialogTrigger isOpen={open} onOpenChange={setOpen}>
        <IconButton
          label="Menu, not logged in"
          icon="more"
          variant="strong"
          tooltipPlacement={placement === "end top" ? "end" : "bottom"}
        />
        <Popover
          className="glade-main-menu-popup"
          placement={placement ?? "bottom start"}
          offset={8}
        >
          <Dialog className="glade-main-menu" aria-label="Menu">
            <MenuParts
              mapName={mapName}
              onHome={onHome}
              onSettings={onSettings}
              close={() => setOpen(false)}
            />
          </Dialog>
        </Popover>
      </DialogTrigger>
    </span>
  );
}
