// Tabs: pick one view out of several (role="tablist"). From the design's category tabs: round
// pills in a row that scrolls sideways and fades at its right edge; the chosen tab takes the
// selected colour and the chunky shadow. Arrow keys move between tabs. A window with sections
// (Settings) stacks its tabs down the left instead: `orientation="vertical"`, each tab with an icon
// before its name and no fill until chosen.

import type { ReactNode } from "react";
import {
  Tab as AriaTab,
  TabList as AriaTabList,
  TabPanel as AriaTabPanel,
  Tabs as AriaTabs,
  type Key,
  type TabListProps as AriaTabListProps,
} from "react-aria-components";
import { Icon, type IconId } from "./icons";
import "./tabs.css";

export interface TabsProps {
  selected?: Key;
  onSelectedChange?: (key: Key) => void;
  /** A row of tabs over the view (default), or a column of tabs left of it. */
  orientation?: "horizontal" | "vertical";
  children: ReactNode;
}

export function Tabs(props: TabsProps) {
  return (
    <AriaTabs
      className="glade-tabs"
      orientation={props.orientation ?? "horizontal"}
      selectedKey={props.selected}
      onSelectionChange={props.onSelectedChange}
    >
      {props.children}
    </AriaTabs>
  );
}

export function TabList<T extends object>(
  props: Omit<AriaTabListProps<T>, "className" | "style"> & { "aria-label": string },
) {
  return <AriaTabList {...props} className="glade-tab-list" />;
}

export function Tab(props: { id: Key; children: string; icon?: IconId }) {
  return (
    <AriaTab id={props.id} className="glade-tab">
      {props.icon && <Icon id={props.icon} size={20} strokeWidth={2.4} />}
      {props.children}
    </AriaTab>
  );
}

export function TabPanel(props: { id: Key; children: ReactNode }) {
  return (
    <AriaTabPanel id={props.id} className="glade-tab-panel">
      {props.children}
    </AriaTabPanel>
  );
}
