// The Menu (docs/planner/screen.md, Menu): the round button in the panel's header and on the rail,
// and the panel it opens, in three parts split by dotted lines. The app row: Home, Settings, Guide,
// Report Issue. Account: logged out, Log In, a sentence and the Library; logged in, who you are
// (View Profile opens Settings → Account), the Library and Log Out. Map: the small label, the
// map's name with its Private pill, then New, Save As and Share. The button is dark with three dots
// for someone logged out, and the accent colour with a person for someone logged in. What can't be
// used yet (until accounts, saving, sharing and the guide exist) is disabled.

import { Button, Icon, IconButton, type IconId } from "@glade/ui";
import { useState, type ReactNode, type RefObject } from "react";
import {
  Button as AriaButton,
  Dialog,
  DialogTrigger,
  Popover,
  Toolbar,
} from "react-aria-components";
import "./main-menu.css";

/** Who is logged in, as the Menu shows them. */
export interface Account {
  username: string;
}

export interface MainMenuProps {
  /** The open map's name. */
  mapName: string;
  /** Who is logged in; null or left out while nobody is. */
  account?: Account | null;
  /** Where the menu opens: under the button (the panel) or beside it (the rail). */
  placement?: "bottom start" | "end top";
  onHome: () => void;
  onSettings: () => void;
  /** View Profile: opens Settings on its Account tab. */
  onProfile?: () => void;
  /** Log Out. Disabled while left out. */
  onLogOut?: () => void;
  /**
   * Set to the element round the Menu button, so a window opened from the menu (Settings) can give
   * focus back to the button when it closes.
   */
  anchor?: RefObject<HTMLSpanElement | null>;
}

/** The Menu button's name: who is logged in, if anyone. */
export function menuLabel(account: Account | null | undefined): string {
  return account ? `Menu, logged in as ${account.username}` : "Menu, not logged in";
}

/** One of the app row's buttons: an icon in a round pill, with its name under it. */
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
        <Icon id={props.icon} size={20} strokeWidth={2.4} />
      </span>
      <span>{props.children}</span>
    </AriaButton>
  );
}

/** A row of the Account part: an icon, a name, and a quiet detail at the right end. */
function MenuRow(props: { icon: IconId; children: string; detail?: string; onPress?: () => void }) {
  return (
    <AriaButton className="glade-main-menu-row" onPress={props.onPress} isDisabled={!props.onPress}>
      <Icon id={props.icon} size={20} strokeWidth={2.4} />
      <span className="glade-main-menu-row-name">{props.children}</span>
      {props.detail && <span className="glade-main-menu-row-detail">{props.detail}</span>}
    </AriaButton>
  );
}

/** One of the Map part's three tiles. They arrive with saving and sharing. */
function MapTile(props: { icon: IconId; children: string }) {
  return (
    <AriaButton className="glade-main-menu-tile" isDisabled>
      <Icon id={props.icon} size={20} strokeWidth={2.4} />
      <span>{props.children}</span>
    </AriaButton>
  );
}

/** A dotted line between two parts. */
const Line = () => <div className="glade-main-menu-line" aria-hidden="true" />;

/** Account, logged out: Log In, what it is for, and the Library. */
function LoggedOut() {
  return (
    <div role="group" aria-label="Account" className="glade-main-menu-part">
      <div className="glade-main-menu-login">
        <Button variant="strong" icon="log-in" isDisabled>
          Log In
        </Button>
        <p className="glade-main-menu-note">Log in to save, share and keep your Library.</p>
      </div>
      <MenuRow icon="library" detail="Maps · Packs">
        Library
      </MenuRow>
    </div>
  );
}

/** Account, logged in: who you are (View Profile), the Library and Log Out. */
function LoggedIn(props: { account: Account; onProfile?: () => void; onLogOut?: () => void }) {
  return (
    <div role="group" aria-label="Account" className="glade-main-menu-part">
      <AriaButton
        className="glade-main-menu-row glade-main-menu-you"
        onPress={props.onProfile}
        isDisabled={!props.onProfile}
      >
        <span className="glade-main-menu-avatar">
          <Icon id="user" size={24} strokeWidth={2.6} />
        </span>
        <span className="glade-main-menu-who">
          <span className="glade-main-menu-username">{props.account.username}</span>
          <span className="glade-main-menu-row-detail">View Profile</span>
        </span>
      </AriaButton>
      <MenuRow icon="library" detail="Maps · Packs">
        Library
      </MenuRow>
      <MenuRow icon="log-out" onPress={props.onLogOut}>
        Log Out
      </MenuRow>
    </div>
  );
}

/** Map: the label, the map's name with where it stands (Private), and the three tiles. */
function MapPart(props: { mapName: string }) {
  return (
    <div role="group" aria-label="Map" className="glade-main-menu-part">
      <div className="glade-main-menu-map">
        <span className="glade-main-menu-label">Map</span>
        <div className="glade-main-menu-name-line">
          <span className="glade-main-menu-name" title={props.mapName}>
            {props.mapName}
          </span>
          <AriaButton
            className="glade-main-menu-pill"
            aria-label="Private: only you can see it. Click to share"
            isDisabled
          >
            <Icon id="lock" size={14} strokeWidth={2.8} />
            <span>Private</span>
          </AriaButton>
        </div>
      </div>
      <div className="glade-main-menu-tiles">
        <MapTile icon="new-file">New</MapTile>
        <MapTile icon="copy">Save As</MapTile>
        <MapTile icon="share">Share</MapTile>
      </div>
    </div>
  );
}

/** The menu's three parts. `close` shuts the menu before a button does its work. */
function MenuParts(props: Omit<MainMenuProps, "anchor"> & { close: () => void }) {
  const go = (run?: () => void) =>
    run &&
    (() => {
      props.close();
      run();
    });
  let account: ReactNode = <LoggedOut />;
  if (props.account) {
    account = (
      <LoggedIn
        account={props.account}
        onProfile={go(props.onProfile)}
        onLogOut={go(props.onLogOut)}
      />
    );
  }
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
        <AppButton icon="report">Report Issue</AppButton>
      </Toolbar>
      <Line />
      {account}
      <Line />
      <MapPart mapName={props.mapName} />
    </>
  );
}

export function MainMenu({ anchor, ...props }: MainMenuProps) {
  const [open, setOpen] = useState(false);
  return (
    <span ref={anchor} className="glade-main-menu-anchor">
      <DialogTrigger isOpen={open} onOpenChange={setOpen}>
        <IconButton
          label={menuLabel(props.account)}
          icon={props.account ? "user" : "more"}
          variant={props.account ? "accent" : "strong"}
          tooltipPlacement={props.placement === "end top" ? "end" : "bottom"}
        />
        <Popover
          className="glade-main-menu-popup"
          placement={props.placement ?? "bottom start"}
          offset={8}
        >
          <Dialog className="glade-main-menu" aria-label="Menu">
            <MenuParts {...props} close={() => setOpen(false)} />
          </Dialog>
        </Popover>
      </DialogTrigger>
    </span>
  );
}
