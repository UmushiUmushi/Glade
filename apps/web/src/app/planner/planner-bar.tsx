// The planner's top bar: on a desktop, a tablet or a small laptop the Studio's (the Menu, the game
// picker, the map's name and its save status, the modes, Undo, Redo, the problems chip and
// Preview), and on a phone the phone's (the Menu, the game's logo, and its tools, layers and time
// in a row). The Menu's Home goes to the home page, and Settings opens the Settings window.

import { MainMenu, StudioTopBar, TopBar, type Account, type UndoRedo } from "@glade/planner";
import { GamePicker, type GameChoice } from "@glade/ui";
import type { ReactNode, RefObject } from "react";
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

export interface PlannerBarProps {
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
  /** Undo and Redo, in the Studio's top bar. */
  history?: UndoRedo;
  /** The save status, after the map's name in the Studio's top bar. */
  save?: ReactNode;
  /** The problems chip, in the Studio's top bar. */
  problems?: ReactNode;
}

/** The Menu, under its button. */
function BarMenu({ mapName, account, menuAnchor, onSettings, onProfile }: PlannerBarProps) {
  const history = useHistory();
  return (
    <MainMenu
      mapName={mapName}
      account={account}
      onProfile={onProfile}
      placement="bottom start"
      anchor={menuAnchor}
      onHome={() => history.push(routePath({ page: "home" }))}
      onSettings={onSettings}
    />
  );
}

export function PlannerBar(props: PlannerBarProps) {
  const history = useHistory();
  const { state, dispatch, time, screen } = props.plan;
  const picker = (compact: boolean) => (
    <GamePicker
      games={gameChoices(props.games, props.game.id)}
      current={props.game.id}
      compact={compact}
      placement="bottom start"
      onPick={(id) => history.push(routePath({ page: "planner", game: id }))}
    />
  );
  if (screen === "phone") {
    return (
      <TopBar
        state={state}
        dispatch={dispatch}
        menu={<BarMenu {...props} />}
        picker={picker(true)}
        layers={props.planner.layers}
        time={time}
        onClearSelection={props.onClearSelection}
      />
    );
  }
  return (
    <StudioTopBar
      state={state}
      dispatch={dispatch}
      menu={<BarMenu {...props} />}
      picker={picker(false)}
      mapName={props.mapName}
      save={props.save}
      modes={props.planner.modes}
      narrow={screen === "tablet"}
      history={props.history}
      problems={props.problems}
    />
  );
}
