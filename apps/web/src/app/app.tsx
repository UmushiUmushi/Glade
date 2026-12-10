// The app's root: picks the page from the URL and gives it its look. A game's planner wears the
// game's theme and icons; every other page wears Glade's own theme. A game with more than one map
// opens the one the address names (?map=sheet), or its first. Light or dark, the interface
// size and less motion come from the user's settings, which a reload keeps. A safety net goes
// round each page, so a crash shows a calm message, not a blank screen. A planner's real map
// lives in an editor worker; the app hands each planner page the way to open one, where its
// actions log, and where its map is kept on this device.

import type { GladeError } from "@glade/errors";
import type { Account, LayoutSetting } from "@glade/planner";
import { gladeTheme, ThemeRoot, type GameIcons, type Theme } from "@glade/ui";
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import type { ApiClient } from "../platform/api-client";
import { browserEditor, type OpenEditor } from "../platform/editor-bridge";
import { memoryMaps, type MapStore } from "../platform/map-store";
import { memoryActions, type ActionLog } from "./action-log";
import "./app.css";
import { plannerOf, games as registry, type GladeGame } from "./games";
import { HomePage } from "./home";
import { HistoryProvider, useRoute } from "./navigation";
import { NotFoundPage, NotReadyPage } from "./not-found";
import { PlannerPage } from "./planner-page";
import type { AppHistory, Route } from "./routes";
import { RegionBoundary } from "./region-boundary";
import {
  memoryLog,
  memorySettings,
  useSettings,
  type BrowserLog,
  type Build,
  type ChangeSettings,
  type MemoryLog,
  type Settings,
  type SettingsStore,
} from "./settings";

export interface AppProps {
  api: ApiClient;
  history: AppHistory;
  onError: (error: GladeError) => void;
  /** The games to offer; the registry's unless a story or test passes its own. */
  games?: readonly GladeGame[];
  /** The planner's layout: auto (the window's size decides) or forced (Settings, stories). */
  layout?: LayoutSetting;
  /** Where the user's settings are kept; in memory (gone on reload) unless one is passed in. */
  settings?: SettingsStore;
  /** Which Glade this is, for Settings → Debugging and About. */
  build?: Build;
  /** This browser's log, for Settings → Debugging; an empty one in memory unless one is passed in. */
  log?: BrowserLog;
  /**
   * Where the planner's actions log, with their ids; unless one is passed in, a logger writing to
   * `log` when that is in memory (stories, tests).
   */
  actions?: ActionLog;
  /** Who is logged in. Nobody until accounts arrive; stories pass someone. */
  account?: Account | null;
  /**
   * Makes a planner's bridge to its editor worker; a real worker in this browser, its errors
   * going to `onError`, unless a story or test passes its own.
   */
  openEditor?: OpenEditor;
  /**
   * Where each game's map is kept on this device, so a reload opens it as it was; in memory (gone
   * on reload) unless one is passed in.
   */
  maps?: MapStore;
}

const DEV_BUILD: Build = { version: "0.0.0-dev", commit: "dev" };

/** What every page may need from the app. */
interface Shared {
  api: ApiClient;
  games: readonly GladeGame[];
  layout: LayoutSetting;
  settings: Settings;
  onSettings: ChangeSettings;
  build: Build;
  log: BrowserLog;
  actions: ActionLog;
  account: Account | null;
  openEditor: OpenEditor;
  maps: MapStore;
  onError: (error: GladeError) => void;
}

/** A page and the look it wears. */
interface Shown {
  page: ReactNode;
  theme: Theme;
  icons?: GameIcons;
}

function show(route: Route, shared: Shared): Shown {
  const { api, games } = shared;
  if (route.page === "home") {
    return { page: <HomePage api={api} games={games} />, theme: gladeTheme };
  }
  const game = route.page === "planner" ? games.find((g) => g.id === route.game) : undefined;
  const map = route.page === "planner" ? route.map : undefined;
  const planner = game && plannerOf(game, map);
  if (game && planner) {
    return {
      page: (
        <PlannerPage
          // Another map is another plan: nothing carries over from the last one.
          key={`${game.id}?${map ?? ""}`}
          game={game}
          planner={planner}
          games={games}
          layout={shared.layout}
          settings={shared.settings}
          onSettings={shared.onSettings}
          build={shared.build}
          account={shared.account}
          log={shared.log}
          actions={shared.actions}
          openEditor={shared.openEditor}
          maps={shared.maps}
          onError={shared.onError}
        />
      ),
      theme: game.theme ?? gladeTheme,
      icons: game.icons,
    };
  }
  if (game && map === undefined) {
    return { page: <NotReadyPage title={game.title} />, theme: gladeTheme };
  }
  return { page: <NotFoundPage />, theme: gladeTheme };
}

/** A real editor worker for each planner page, reporting to whatever `onError` is by then. */
function useBrowserEditor(onError: (error: GladeError) => void): OpenEditor {
  const report = useRef(onError);
  useEffect(() => {
    report.current = onError;
  }, [onError]);
  return useMemo(() => () => browserEditor(window, (error) => report.current(error)), []);
}

export function App(props: AppProps) {
  const { api, history, onError, games = registry, layout = "auto", build = DEV_BUILD } = props;
  const store = useMemo(() => props.settings ?? memorySettings(), [props.settings]);
  const [settings, onSettings] = useSettings(store);
  const log = useMemo(() => props.log ?? memoryLog(), [props.log]);
  const actions = useMemo(
    () => props.actions ?? memoryActions("write" in log ? (log as MemoryLog) : { write() {} }),
    [props.actions, log],
  );
  const route = useRoute(history);
  const account = props.account ?? null;
  const browser = useBrowserEditor(onError);
  const openEditor = props.openEditor ?? browser;
  const memory = useMemo(() => memoryMaps(), []);
  const maps = props.maps ?? memory;
  const shared = { api, games, layout, settings, onSettings, build, log, actions, account };
  const shown = show(route, { ...shared, openEditor, maps, onError });
  const { page, theme, icons } = shown;
  return (
    <HistoryProvider value={history}>
      <ThemeRoot
        theme={theme}
        icons={icons}
        mode={settings.theme}
        interfaceSize={settings.interfaceSize / 100}
        reduceMotion={settings.reduceMotion}
      >
        <div className="glade-app">
          <RegionBoundary key={route.page} region="page" onError={onError}>
            {page}
          </RegionBoundary>
        </div>
      </ThemeRoot>
    </HistoryProvider>
  );
}
