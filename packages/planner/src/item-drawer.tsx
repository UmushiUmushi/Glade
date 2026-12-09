// The item drawer (docs/planner/screen.md, Items mode: the item drawer): what the toolbox holds in
// a mode that places items. Its first row, left to right: search (a round button that grows into a
// field), the category tabs (All, then the game's), Sort, and the item count. Under it: the New
// Item tile (greyed until the builder exists), then a card for each item, with a picture drawn
// from its model, its name, and its name and footprint on hover. Only the catalog's items the open map
// takes come here (the game's ui package asks the profile). A click on a card takes it in hand
// (Place: each click on the map places one), and a click on the card in hand puts it down; the
// card in hand is highlighted, pressed, in the selected colour.
//
// Keys: `/` opens the search from anywhere (keys.ts; the page calls `openSearch`). `↓` in the
// field goes to the first card, `↑` from a card back to the field. The cards are one toolbar: Tab
// reaches one card, the arrows, Home and End move along them (New Item is left of the first card).
// Esc in the field clears it, then closes it. The row of cards has no scroll bar: a mouse wheel
// scrolls it sideways.
//
// The tab, the search and the order are the planner's, per mode (state.ts), so they survive a
// change of mode. On a phone the count is on the sheet's top line instead (drawerCount), and the
// tiles are a little smaller. On the desktop the drawer is the Items panel (`panel`): the count is
// on the panel's heading line, Sort has its own row under the tabs and opens downward, and the
// cards wrap, three to a row, scrolling down.

import { Icon, IconButton, Menu, MenuItem, Tab, TabList, TabPanel, Tabs, Tooltip } from "@glade/ui";
import {
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type Ref,
  type RefObject,
} from "react";
import { Button as AriaButton, ToggleButton } from "react-aria-components";
import {
  ALL_TAB,
  DRAWER_SORTS,
  isSearching,
  itemCount,
  shownItems,
  shownTab,
  type DrawerCategory,
  type DrawerItem,
  type DrawerSort,
  type DrawerView,
} from "./drawer-items";
import { ItemPicture } from "./item-picture";
import { rowStep } from "./mode-buttons";
import "./item-drawer.css";

/** What the page may ask of the drawer. */
export interface ItemDrawerHandle {
  /** Opens the search field (if it is closed) and puts the keyboard in it: the `/` key. */
  openSearch(): void;
}

export interface ItemDrawerProps {
  /** The catalog's items the open map takes, as cards. */
  items: readonly DrawerItem[];
  /** The game's categories, the tabs after All. */
  categories: readonly DrawerCategory[];
  /** The tab, the search and the order: the planner's, for this mode. */
  view: DrawerView;
  onView: (change: Partial<DrawerView>) => void;
  /** On a phone: the count is on the sheet's top line, and the tiles are smaller. */
  phone?: boolean;
  /** In the desktop's Items panel: the count is on its heading line, and the cards wrap. */
  panel?: boolean;
  /** The card in hand (Place), by its item's id; null or left out for none. */
  inHand?: string | null;
  /** A click on a card: takes it in hand, or puts it down when it is the one in hand. */
  onCard?: (id: string) => void;
  ref?: Ref<ItemDrawerHandle>;
}

/** The count over the cards the drawer shows: "19 items", or "3 items match" while searching. */
export function drawerCount(
  items: readonly DrawerItem[],
  categories: readonly DrawerCategory[],
  view: DrawerView,
): string {
  return itemCount(shownItems(items, categories, view).length, isSearching(view));
}

/** Where the keyboard goes once the drawer has drawn: the field or the round button. */
type FocusAfter = "field" | "button" | null;

/** The search: a round button, or once open a field about 60 % of the row with a close button. */
function SearchControl(props: {
  view: DrawerView;
  onView: ItemDrawerProps["onView"];
  field: RefObject<HTMLInputElement | null>;
  button: RefObject<HTMLSpanElement | null>;
  focusAfter: (where: FocusAfter) => void;
  onDown: () => void;
}) {
  const { view, onView, field, button } = props;
  const id = useId();
  if (!view.searching && !isSearching(view)) {
    return (
      <span ref={button} className="glade-drawer-search-button">
        <IconButton
          label="Search the catalog"
          icon="search"
          shortcut="/"
          variant="float"
          onPress={() => {
            props.focusAfter("field");
            onView({ searching: true });
          }}
        />
      </span>
    );
  }
  const close = () => {
    props.focusAfter("button");
    onView({ searching: false, query: "" });
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      props.onDown();
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      if (view.query) onView({ query: "" });
      else close();
    }
  };
  return (
    <div className="glade-drawer-search">
      <Icon id="search" size={20} strokeWidth={2.8} />
      <label htmlFor={id} className="glade-drawer-hidden">
        Search the catalog
      </label>
      <input
        ref={field}
        id={id}
        type="search"
        className="glade-drawer-search-field"
        placeholder="Search by name, kind or ID"
        autoComplete="off"
        spellCheck={false}
        value={view.query}
        onChange={(e) => onView({ query: e.target.value })}
        onKeyDown={onKeyDown}
      />
      <IconButton label="Close search" icon="close" variant="strong" size={36} onPress={close} />
    </div>
  );
}

/** Sort: a pill that opens a menu upward (downward in a panel) with the four orders, ticked. */
function SortMenu(props: { sort: DrawerSort; onSort: (sort: DrawerSort) => void; down?: boolean }) {
  const label = DRAWER_SORTS.find((s) => s.id === props.sort)?.label ?? "";
  return (
    <Menu
      label="Sort items"
      placement={props.down ? "bottom end" : "top end"}
      width={220}
      selected={props.sort}
      onSelectedChange={(id) => props.onSort(id as DrawerSort)}
      trigger={
        <Tooltip text={`Sort: ${label}`} placement={props.down ? "bottom" : "top"}>
          <AriaButton className="glade-drawer-sort" aria-label={`Sort: ${label}`}>
            <Icon id="sort" size={18} strokeWidth={2.6} />
            <span>Sort</span>
          </AriaButton>
        </Tooltip>
      }
    >
      {DRAWER_SORTS.map((s) => (
        <MenuItem key={s.id} id={s.id}>
          {s.label}
        </MenuItem>
      ))}
    </Menu>
  );
}

/**
 * One item's card: its picture on a tile, its name under it (cut short with "…" if it is too
 * long), and on hover its whole name and its footprint: "Sofa · 2 × 1 tiles". Pressed while it is
 * in hand.
 */
function ItemCard(props: {
  item: DrawerItem;
  tabbable: boolean;
  inHand: boolean;
  onCard?: (id: string) => void;
}) {
  const { item, onCard } = props;
  return (
    <Tooltip text={`${item.name} · ${item.footprint}`} placement="top">
      <ToggleButton
        className="glade-card"
        data-card={item.id}
        aria-label={`${item.name}, ${item.kind}`}
        excludeFromTabOrder={!props.tabbable}
        isSelected={props.inHand}
        onChange={() => onCard?.(item.id)}
      >
        <span className="glade-card-tile">
          <ItemPicture picture={item.picture} />
        </span>
        <span className="glade-card-name">{item.name}</span>
      </ToggleButton>
    </Tooltip>
  );
}

/** The id `data-card` gives the New Item tile among the cards. */
const NEW_ITEM = "\u0000new";

export function ItemDrawer(props: ItemDrawerProps) {
  const { items, categories, view, onView, phone = false, panel = false } = props;
  const { inHand = null, onCard, ref } = props;
  const field = useRef<HTMLInputElement>(null);
  const button = useRef<HTMLSpanElement>(null);
  const cards = useRef<HTMLDivElement>(null);
  const [focusAfter, setFocusAfter] = useState<{ where: FocusAfter }>({ where: null });
  const [lastCard, setLastCard] = useState<string | null>(null);

  const searching = isSearching(view);
  const tab = shownTab(view, categories);
  const shown = shownItems(items, categories, view);

  // A mouse wheel scrolls the row of cards sideways: it has no scroll bar.
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const row = (e.target as Element).closest?.(".glade-drawer-cards");
      if (!row || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      if (row.scrollWidth <= row.clientWidth) return;
      e.preventDefault();
      row.scrollLeft += e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // The keyboard goes to the field or the round button once they are drawn.
  useEffect(() => {
    if (focusAfter.where === "field") field.current?.focus();
    if (focusAfter.where === "button") button.current?.querySelector("button")?.focus();
  }, [focusAfter]);
  const focusLater = (where: FocusAfter) => setFocusAfter({ where });

  useImperativeHandle(ref, () => ({
    openSearch() {
      if (!view.searching) onView({ searching: true });
      focusLater("field");
      field.current?.select();
    },
  }));

  /** The cards and the New Item tile, in order, as the keyboard moves along them. */
  const cardButtons = () => [
    ...(cards.current?.querySelectorAll<HTMLElement>("[data-card]") ?? []),
  ];
  const firstCard = () => cardButtons()[1]?.focus();

  // Tab reaches one card: the one the keyboard was on last, else the first item's.
  const tabbable =
    lastCard !== null && (lastCard === NEW_ITEM || shown.some((i) => i.id === lastCard))
      ? lastCard
      : (shown[0]?.id ?? NEW_ITEM);
  const onCardFocus = (e: FocusEvent<HTMLDivElement>) => {
    const id = (e.target as Element).closest("[data-card]")?.getAttribute("data-card");
    if (id) setLastCard(id);
  };
  const onCardKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key === "ArrowUp" && field.current) {
      e.preventDefault();
      e.stopPropagation();
      field.current.focus();
      return;
    }
    const all = cardButtons();
    const at = all.findIndex((b) => b.contains(e.target as Node));
    const next = at < 0 ? null : rowStep(e.key, at, all.length);
    if (next === null) return;
    // Taken here, the arrows don't move the map.
    e.preventDefault();
    e.stopPropagation();
    all[next].focus();
  };

  // A click on the chosen tab while searching ends the search, as a click on another tab does.
  const onTabClick = (e: MouseEvent<HTMLDivElement>) => {
    const tabEl = (e.target as Element).closest('[role="tab"]');
    if (searching && tabEl?.getAttribute("aria-selected") === "true") onView({ query: "" });
  };

  return (
    <div
      ref={root}
      className="glade-drawer"
      data-phone={phone ? "" : undefined}
      data-panel={panel ? "" : undefined}
    >
      <Tabs selected={tab} onSelectedChange={(key) => onView({ tab: String(key), query: "" })}>
        <div className="glade-drawer-row">
          <SearchControl
            view={view}
            onView={onView}
            field={field}
            button={button}
            focusAfter={focusLater}
            onDown={firstCard}
          />
          <div
            className="glade-drawer-tabs"
            data-searching={searching ? "" : undefined}
            onClick={onTabClick}
          >
            <TabList aria-label="Catalog categories">
              {[{ id: ALL_TAB, label: "All" }, ...categories].map((c) => (
                <Tab key={c.id} id={c.id}>
                  {c.label}
                </Tab>
              ))}
            </TabList>
          </div>
          {!panel && <SortMenu sort={view.sort} onSort={(sort) => onView({ sort })} />}
          {!phone && (
            <span className={panel ? "glade-drawer-hidden" : "glade-drawer-count"} role="status">
              {itemCount(shown.length, searching)}
            </span>
          )}
        </div>
        {panel && (
          <div className="glade-drawer-tools">
            <SortMenu sort={view.sort} onSort={(sort) => onView({ sort })} down />
          </div>
        )}
        {/* One panel, the chosen tab's; a new one for each tab, as React Aria keeps them by id. */}
        <TabPanel key={tab} id={tab}>
          <div
            ref={cards}
            role="toolbar"
            aria-label={searching ? "Search results" : "Items"}
            aria-orientation="horizontal"
            className="glade-drawer-cards"
            onFocus={onCardFocus}
            onKeyDown={onCardKey}
          >
            <button
              type="button"
              className="glade-card"
              data-card={NEW_ITEM}
              aria-label="New item: open the builder"
              aria-disabled="true"
              tabIndex={tabbable === NEW_ITEM ? 0 : -1}
            >
              <span className="glade-card-tile" data-new="">
                <Icon id="plus" size={phone ? 30 : 36} strokeWidth={3} />
              </span>
              <span className="glade-card-name">New Item</span>
            </button>
            {shown.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                tabbable={tabbable === item.id}
                inHand={inHand === item.id}
                onCard={onCard}
              />
            ))}
            {searching && !shown.length && (
              <p className="glade-drawer-empty">
                Nothing matches “{view.query.trim()}”. Try a kind, like Lamp or Fence.
              </p>
            )}
          </div>
        </TabPanel>
      </Tabs>
    </div>
  );
}
