// The app's pages and their URLs (docs/architecture.md, The two apps): the home page at /, each
// game's planner at /<game>/planner, and a page for anything else. A game with more than one map
// opens another with ?map=<id>: /_fixture/planner?map=sheet. The browser's history is passed in,
// so tests and stories run the app at any URL without a browser. A game's id, and a map's, is
// lower case letters, digits, hyphens and underscores: "petit-planet", or the test game's "_fixture".

export type Route =
  | { page: "home" }
  | { page: "planner"; game: string; map?: string }
  | { page: "not-found"; path: string };

const ID = /^[a-z0-9_-]+$/;

/**
 * The page a URL path opens. A trailing slash and a hash don't change it; of the query, only a
 * planner's `map` counts.
 */
export function parseRoute(path: string): Route {
  const [beforeHash] = path.split("#");
  const [pathname, query = ""] = beforeHash.split("?");
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (clean === "/") return { page: "home" };
  const parts = clean.split("/").slice(1);
  if (parts.length === 2 && parts[1] === "planner" && ID.test(parts[0])) {
    const map = new URLSearchParams(query).get("map");
    if (map === null) return { page: "planner", game: parts[0] };
    if (ID.test(map)) return { page: "planner", game: parts[0], map };
  }
  return { page: "not-found", path: clean };
}

/** The URL path of a page. */
export function routePath(route: Route): string {
  switch (route.page) {
    case "home":
      return "/";
    case "planner":
      return `/${route.game}/planner${route.map === undefined ? "" : `?map=${route.map}`}`;
    case "not-found":
      return route.path;
  }
}

/** The browser's address and history, as the app uses them. */
export interface AppHistory {
  /** The current URL path, with its query: "/_fixture/planner?map=sheet". */
  path(): string;
  /** Go to a path, adding a history entry. */
  push(path: string): void;
  /** Called when the path changes by back or forward; returns a function that stops it. */
  listen(onChange: () => void): () => void;
}

/** The real browser history. */
export function browserHistory(w: Window): AppHistory {
  const listeners = new Set<() => void>();
  return {
    path: () => w.location.pathname + w.location.search,
    push(path) {
      if (path === w.location.pathname + w.location.search) return;
      w.history.pushState(null, "", path);
      listeners.forEach((run) => run());
    },
    listen(onChange) {
      listeners.add(onChange);
      w.addEventListener("popstate", onChange);
      return () => {
        listeners.delete(onChange);
        w.removeEventListener("popstate", onChange);
      };
    },
  };
}

/** A history in memory, for tests and stories. */
export function memoryHistory(start = "/"): AppHistory & { entries: string[] } {
  const entries = [start];
  const listeners = new Set<() => void>();
  return {
    entries,
    path: () => entries[entries.length - 1],
    push(path) {
      if (path === entries[entries.length - 1]) return;
      entries.push(path);
      listeners.forEach((run) => run());
    },
    listen(onChange) {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
  };
}
