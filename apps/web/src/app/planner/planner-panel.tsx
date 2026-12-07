// The planner's side panel, or the rail when it is minimized, or the phone's top bar, with the
// Menu (Home goes to the home page, Settings opens the Settings window) and the game picker to
// suit: the pill in the panel, the game's logo on the rail and the top bar.

import {
  EnvironmentSection,
  MainMenu,
  Rail,
  SidePanel,
  TopBar,
  type Account,
} from "@glade/planner";
import { GamePicker, type GameChoice } from "@glade/ui";
import type { RefObject } from "react";
import type { GamePlanner, GladeGame } from "../games";
import { useHistory } from "../navigation";
import { routePath } from "../routes";
import type { Plan } from "./use-planner";

/**
 * The games as the picker lists them: each in its own title font, the unready ones "Soon". The
 * test game is listed only while it is the one open.
 */
export function gameChoices(games: readonly GladeGame[], current: string): GameChoice[] {
  return games
    .filter((g) => !g.test || g.id === current)
    .map((g) => ({
      id: g.id,
      title: g.title,
      titleFont: g.theme?.shape.fontTitle,
      ready: g.planner !== null,
      logo: g.logo,
    }));
}

export interface PlannerPanelProps {
  game: GladeGame;
  games: readonly GladeGame[];
  planner: GamePlanner;
  plan: Plan;
  /** The open map's name, for the Menu. */
  mapName: string;
  /** Who is logged in, for the Menu; null while nobody is. */
  account: Account | null;
  /** Set to the element round the Menu button, to give focus back after Settings. */
  menuAnchor: RefObject<HTMLSpanElement | null>;
  onSettings: () => void;
  /** View Profile: Settings on its Account tab. */
  onProfile: () => void;
  onClearSelection: () => void;
}

/** The Menu: under its button in the panel and the top bar, beside it on the rail. */
function PanelMenu({
  mapName,
  account,
  menuAnchor,
  onSettings,
  onProfile,
  rail,
}: PlannerPanelProps & { rail: boolean }) {
  const history = useHistory();
  return (
    <MainMenu
      mapName={mapName}
      account={account}
      onProfile={onProfile}
      placement={rail ? "end top" : "bottom start"}
      anchor={menuAnchor}
      onHome={() => history.push(routePath({ page: "home" }))}
      onSettings={onSettings}
    />
  );
}

export function PlannerPanel(props: PlannerPanelProps) {
  const history = useHistory();
  const { state, dispatch, time, screen } = props.plan;
  const picker = (compact: boolean, placement?: "bottom start") => (
    <GamePicker
      games={gameChoices(props.games, props.game.id)}
      current={props.game.id}
      compact={compact}
      placement={placement}
      onPick={(id) => history.push(routePath({ page: "planner", game: id }))}
    />
  );
  if (screen === "phone") {
    return (
      <TopBar
        state={state}
        dispatch={dispatch}
        menu={<PanelMenu {...props} rail={false} />}
        picker={picker(true, "bottom start")}
        layers={props.planner.layers}
        time={time}
        onClearSelection={props.onClearSelection}
      />
    );
  }
  if (state.panel === "rail") {
    return (
      <Rail
        state={state}
        dispatch={dispatch}
        menu={<PanelMenu {...props} rail />}
        picker={picker(true)}
        layers={props.planner.layers}
        time={time}
        onClearSelection={props.onClearSelection}
      />
    );
  }
  return (
    <SidePanel
      state={state}
      dispatch={dispatch}
      menu={<PanelMenu {...props} rail={false} />}
      picker={picker(false)}
      layers={props.planner.layers}
      environment={
        // A map with a fixed look (one time, no seasons) has no Environment section.
        time.stops.length > 1 && (
          <EnvironmentSection
            state={state}
            dispatch={dispatch}
            stops={time.stops}
            hasSnow={time.hasSnow}
          />
        )
      }
      onClearSelection={props.onClearSelection}
    />
  );
}
