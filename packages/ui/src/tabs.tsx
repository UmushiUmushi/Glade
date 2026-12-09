// Tabs: pick one view out of several (role="tablist"). From the design's category tabs: round
// pills in a row that scrolls sideways and fades at its right edge; the chosen tab takes the
// selected colour and the chunky shadow. Arrow keys move between tabs. The row has no scroll bar:
// a mouse wheel over it scrolls it sideways (a trackpad's sideways swipe scrolls it as usual), and
// it fades at an edge only while more tabs lie past that edge. A window with sections
// (Settings) stacks its tabs down the left instead: `orientation="vertical"`, each tab with an icon
// before its name and no fill until chosen.

import { useEffect, useRef, type ReactNode, type RefObject } from "react";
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
  const ref = useRef<HTMLDivElement>(null);
  useSidewaysRow(ref);
  return <AriaTabList {...props} ref={ref} className="glade-tab-list" />;
}

/** How far a wheel turns, in pixels: some mice count in lines, a few in pages. */
function wheelPixels(e: WheelEvent, row: HTMLElement) {
  if (e.deltaMode === WheelEvent.DOM_DELTA_LINE) return e.deltaY * 16;
  if (e.deltaMode === WheelEvent.DOM_DELTA_PAGE) return e.deltaY * row.clientWidth;
  return e.deltaY;
}

/**
 * A row of tabs that scrolls sideways: a wheel turned over it scrolls it (and never the page or
 * the map under it, also when the tabs all fit), and it is marked `data-more-before` or
 * `data-more-after` while tabs lie past its left or right edge, which fades that edge (tabs.css).
 * A column of tabs is left alone.
 */
function useSidewaysRow(ref: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const row = ref.current;
    if (!row) return;
    const sideways = () => row.getAttribute("aria-orientation") !== "vertical";
    const mark = () => {
      const on = sideways();
      const past = row.scrollWidth - row.clientWidth - row.scrollLeft;
      row.toggleAttribute("data-more-before", on && row.scrollLeft > 1);
      row.toggleAttribute("data-more-after", on && past > 1);
    };
    const onWheel = (e: WheelEvent) => {
      // A sideways swipe is the browser's; a pinch (ctrl) zooms the page as everywhere else.
      if (!sideways() || e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      row.scrollLeft += wheelPixels(e, row);
      mark(); // now, not on the scroll event a frame later
    };
    // The row's size and the tabs' (a new category, a longer name, a late font) move its end.
    const sizes = new ResizeObserver(mark);
    const watchTabs = () => {
      sizes.disconnect();
      sizes.observe(row);
      for (const tab of row.children) sizes.observe(tab);
      mark();
    };
    const tabs = new MutationObserver(watchTabs);
    watchTabs();
    tabs.observe(row, { childList: true });
    row.addEventListener("scroll", mark, { passive: true });
    row.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      sizes.disconnect();
      tabs.disconnect();
      row.removeEventListener("scroll", mark);
      row.removeEventListener("wheel", onWheel);
    };
  }, [ref]);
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
