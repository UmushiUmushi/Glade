// What the item drawer lists (docs/planner/screen.md, Items mode: the item drawer), as plain
// functions so the rules are tested without a screen: the cards of the chosen tab, or the matches
// of a search across every tab, in the chosen order, and the count over them ("19 items", "3 items
// match"). Search reads an item's name, kind, id, category and tags, and forgives a typo: one
// letter wrong, missing, extra or two swapped, in a word of 4 letters or more (two in a word of 8
// or more). Where some items match exactly, near misses are left out.

import type { Model } from "@glade/render";

/** One item of the catalog, as its card shows it. Every word is the game's. */
export interface DrawerItem {
  /** Its catalog type, unique: search finds it by this too. */
  id: string;
  /** "Wooden Chair". */
  name: string;
  /** Its kind in words: "Tree". */
  kind: string;
  /** Its category's id: the tab it is under. */
  category: string;
  /** Free words that search reads: materials, traits. */
  tags: readonly string[];
  /** The pack it comes from; none for the game's base items, which sort first. */
  pack?: string;
  /** Its place in the catalog, oldest first: Newest first lists the highest first. */
  added: number;
  /** How much ground it takes, in any unit the game keeps to: Biggest first lists it by this. */
  area: number;
  /** Its footprint in the game's words, shown on hover: "1 × 2 tiles". */
  footprint: string;
  /** What its picture is drawn from: its model, and how many tiles tall a block of it is. */
  picture?: { model: Model; blockSize?: number };
}

/** One of the game's categories: a tab after All. */
export interface DrawerCategory {
  id: string;
  label: string;
}

/** The tab that lists every item. */
export const ALL_TAB = "all";

export type DrawerSort = "name" | "newest" | "biggest" | "pack";

/** Sort's choices, in the menu's order. */
export const DRAWER_SORTS: readonly { id: DrawerSort; label: string }[] = [
  { id: "name", label: "Name A–Z" },
  { id: "newest", label: "Newest first" },
  { id: "biggest", label: "Biggest first" },
  { id: "pack", label: "Pack" },
];

/** What the drawer is set to: kept per mode by the planner, so it survives a change of mode. */
export interface DrawerView {
  /** The chosen tab: All or a category's id. */
  tab: string;
  /** What is typed in the search field. */
  query: string;
  /** The search field is open (in place of its round button). */
  searching: boolean;
  sort: DrawerSort;
}

export const DRAWER_START: DrawerView = { tab: ALL_TAB, query: "", searching: false, sort: "name" };

/** Lower case, without accents, cut into words of letters and digits. */
export function words(text: string): string[] {
  return text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/**
 * How many letters differ between `a` and `b`, counting two swapped neighbours as one
 * (optimal string alignment), or `max + 1` as soon as it is sure to be more than `max`.
 */
export function typoDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let before: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let d = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d = Math.min(d, before[j - 2] + 1);
      }
      row.push(d);
      best = Math.min(best, d);
    }
    if (best > max) return max + 1;
    before = prev;
    prev = row;
  }
  return prev[b.length];
}

/** How many typos a query word of this length may have. */
const typosAllowed = (length: number) => (length >= 8 ? 2 : length >= 4 ? 1 : 0);

/** How well a query word matches: 2 exactly or as the start of a word, 1 with a typo, 0 not. */
function wordMatch(q: string, target: readonly string[]): 0 | 1 | 2 {
  if (target.some((w) => w.startsWith(q))) return 2;
  const max = typosAllowed(q.length);
  if (!max) return 0;
  // A typo in a whole word, or in the start of one still being typed.
  const near = target.some(
    (w) =>
      typoDistance(q, w, max) <= max ||
      (w.length > q.length && typoDistance(q, w.slice(0, q.length), max) <= max),
  );
  return near ? 1 : 0;
}

/** Every word search reads on an item: name, kind, id, its category's name, tags. */
function searchWords(item: DrawerItem, categories: readonly DrawerCategory[]): string[] {
  const category = categories.find((c) => c.id === item.category)?.label ?? item.category;
  return [item.name, item.kind, item.id, category, ...item.tags].flatMap(words);
}

/**
 * The items a search finds, in any tab: every word of the query must match a word of the item.
 * Items that match exactly (or by the start of a word) leave out those that only match with a
 * typo; with no exact match, the near ones show. An empty query finds nothing.
 */
export function searchItems(
  items: readonly DrawerItem[],
  categories: readonly DrawerCategory[],
  query: string,
): DrawerItem[] {
  const q = words(query);
  if (!q.length) return [];
  const scored = items.map((item) => {
    const target = searchWords(item, categories);
    return { item, level: Math.min(...q.map((w) => wordMatch(w, target))) };
  });
  const best = Math.max(0, ...scored.map((s) => s.level));
  if (!best) return [];
  return scored.filter((s) => s.level === best).map((s) => s.item);
}

const byName = (a: DrawerItem, b: DrawerItem) =>
  a.name.localeCompare(b.name) || a.id.localeCompare(b.id);

const ORDERS: Record<DrawerSort, (a: DrawerItem, b: DrawerItem) => number> = {
  name: byName,
  newest: (a, b) => b.added - a.added || byName(a, b),
  biggest: (a, b) => b.area - a.area || byName(a, b),
  // The game's own items first, then each pack by its name.
  pack: (a, b) =>
    (a.pack === undefined ? 0 : 1) - (b.pack === undefined ? 0 : 1) ||
    (a.pack ?? "").localeCompare(b.pack ?? "") ||
    byName(a, b),
};

/** Items in the chosen order. */
export function sortItems(items: readonly DrawerItem[], sort: DrawerSort): DrawerItem[] {
  return [...items].sort(ORDERS[sort]);
}

/** The tab to show: the chosen one, or All when the game has no category of that id. */
export function shownTab(view: DrawerView, categories: readonly DrawerCategory[]): string {
  return categories.some((c) => c.id === view.tab) ? view.tab : ALL_TAB;
}

/** Whether a search is under way: something other than spaces is typed. */
export const isSearching = (view: DrawerView) => view.query.trim() !== "";

/** The cards the drawer shows: a search's matches across every tab, or the tab's items; sorted. */
export function shownItems(
  items: readonly DrawerItem[],
  categories: readonly DrawerCategory[],
  view: DrawerView,
): DrawerItem[] {
  if (isSearching(view)) return sortItems(searchItems(items, categories, view.query), view.sort);
  const tab = shownTab(view, categories);
  const inTab = tab === ALL_TAB ? items : items.filter((i) => i.category === tab);
  return sortItems(inTab, view.sort);
}

/** The count after the row: "19 items", "1 item"; while searching, "3 items match", "1 item matches". */
export function itemCount(count: number, searching: boolean): string {
  const noun = count === 1 ? "item" : "items";
  if (!searching) return `${count} ${noun}`;
  return `${count} ${noun} ${count === 1 ? "matches" : "match"}`;
}
