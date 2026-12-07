// The game picker: a dark pill with the current game's name in its own title font and a ▾, which
// opens a "Switch game" menu. Each game's name is in its own title font; games that aren't ready
// show "Soon" and can't be picked. From the design's side panel header; on the rail and the
// phone's top bar it is a round button with the game's small logo, named by its tooltip.

import { Button as AriaButton } from "react-aria-components";
import { Icon, type IconId } from "./icons";
import { Menu, MenuItem } from "./menu";
import { Tooltip } from "./tooltip";
import "./game-picker.css";

export interface GameChoice {
  /** The game's id, as in its URLs. */
  id: string;
  /** Its name, as Glade shows it. */
  title: string;
  /** Its title font (a CSS font family); the current theme's title font when not given. */
  titleFont?: string;
  /** False for a game that isn't ready yet: shown as "Soon", not pickable. */
  ready: boolean;
  /** The game's small logo, for the rail; a globe when the game draws none. */
  logo?: IconId;
}

export interface GamePickerProps {
  games: GameChoice[];
  /** The current game's id. */
  current: string;
  onPick: (id: string) => void;
  /** The rail's round button with the game's logo, instead of the pill with its name. */
  compact?: boolean;
  /**
   * Where the menu opens: under the button (the panel, the phone's top bar) or beside it (the
   * rail). By default under the pill and beside the compact button.
   */
  placement?: "bottom start" | "end top";
}

export function GamePicker({ games, current, onPick, compact, placement }: GamePickerProps) {
  const here = games.find((g) => g.id === current);
  const title = here?.title ?? current;
  const where = placement ?? (compact ? "end top" : "bottom start");
  const button = (
    <AriaButton
      className="glade-game-picker"
      data-compact={compact ? "" : undefined}
      aria-label={`Game: ${title}. Switch game`}
    >
      {compact ? (
        <Icon id={here?.logo ?? "globe"} size={22} />
      ) : (
        <>
          <span className="glade-game-picker-title" style={{ fontFamily: here?.titleFont }}>
            {title}
          </span>
          <Icon id="chevron-down" size={20} strokeWidth={2.8} />
        </>
      )}
    </AriaButton>
  );
  return (
    <Menu
      label="Switch game"
      width={250}
      selected={current}
      onSelectedChange={(id) => {
        if (id !== current) onPick(String(id));
      }}
      placement={where}
      trigger={
        compact ? (
          // The logo alone doesn't say which game: its tooltip (or a long press) does.
          <Tooltip text={title} placement={where === "end top" ? "end" : "bottom"}>
            {button}
          </Tooltip>
        ) : (
          button
        )
      }
    >
      {games.map((g) => (
        <MenuItem
          key={g.id}
          id={g.id}
          titleFont={g.titleFont ?? "var(--font-title)"}
          badge={g.ready ? undefined : "Soon"}
          isDisabled={!g.ready}
        >
          {g.title}
        </MenuItem>
      ))}
    </Menu>
  );
}
