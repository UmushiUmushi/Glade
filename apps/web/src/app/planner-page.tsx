// A game's planner at /<game>/planner, in the game's own look. On a desktop, a tablet or a small
// laptop it is the Studio layout: the map fills the window and the controls float on it. The top
// bar (the Menu, the game picker, the map's name, the modes, Undo, Redo, the problems chip and
// Preview), the tool rail (Pointer, Select), the options bar (what the tool in hand needs), the
// panels at the right (the item drawer or the palette in a mode that has it, Layers, Environment)
// and the view
// controls at the bottom of the map drive the planner's own state; the layer rows hide map layers
// and the time and snow set the look in the viewport. In Preview only the map shows. The Menu's
// Settings opens the Settings window here, over the planner, on the tab it was left on; View
// Profile opens it on Account. The map on screen is a read-only copy: the real one lives in the
// editor worker, which the page reaches through a bridge (use-map-copy.ts). On a phone the top bar
// is the phone's and the toolbox a sheet over the map, its top line naming the mode and the tool
// in hand, or the item count in the drawer's modes; a tap or a drag on that line opens or closes
// it. A click on an item card takes it in hand: a see-through copy follows the pointer over the
// map, and each click on the map places one (planner/use-placing.ts), through the action pipeline,
// logging to `actions`. A placing the rules refuse adds a message to the problems chip
// (planner/use-problems.ts), which F8 opens at its newest message. With the Pointer in Items mode a
// click selects (planner/use-selecting.ts); Esc and Clear Selection clear it. A drag on an item or
// on the selection moves it (planner/use-moving.ts): one undo step, or on a spot the rules refuse
// nothing moved, the copy red and the problems chip saying why. In Paths, Brush and Eraser outline
// the tiles a press would change and paint a stroke or a click (planner/use-painting.ts): one undo
// step; tiles the rules refuse stay as they were, and the problems chip says why. With Rectangle,
// Circle or Freehand in hand a drag draws the shape and selects what it touches
// (planner/use-shaping.ts). The selection bar
// over it, and R, Shift + R, Delete and Backspace, turn and delete the selected items; a turn the
// rules refuse adds a message to the problems chip too. Undo and Redo, by their buttons or their
// keys, take a change back and bring it again (planner/use-undo.ts). Every change is kept on this
// device by itself, and a reload opens the map as it was: the save status after the map's name (on
// a phone under Undo and Redo) says where saving stands, and a save the browser refused adds a
// message to the problems chip.

import type { GladeError } from "@glade/errors";
import {
  drawerCount,
  drawerView,
  ItemDrawer,
  OptionsBar,
  Palette,
  pickedSwatch,
  PlannerLayout,
  ProblemsChip,
  SaveStatus,
  StudioPanels,
  Toolbox,
  ToolRail,
  toolInHandName,
  type Account,
  type ItemDrawerHandle,
  type ProblemsChipHandle,
  type LayoutSetting,
  type ModeDef,
} from "@glade/planner";
import { gladeTheme } from "@glade/ui";
import type { Viewport } from "@glade/viewport";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import type { OpenEditor } from "../platform/editor-bridge";
import type { MapStore } from "../platform/map-store";
import type { ActionLog } from "./action-log";
import type { GamePlanner, GladeGame } from "./games";
import { PlannerBar } from "./planner/planner-bar";
import { PlannerMap } from "./planner/planner-map";
import { useMapCopy } from "./planner/use-map-copy";
import { useMoving } from "./planner/use-moving";
import { usePainting } from "./planner/use-painting";
import { useShaping } from "./planner/use-shaping";
import { usePlacing } from "./planner/use-placing";
import { usePlanner } from "./planner/use-planner";
import { useProblems } from "./planner/use-problems";
import { useSelecting, type Selecting } from "./planner/use-selecting";
import { useUndo } from "./planner/use-undo";
import {
  SettingsWindow,
  type BrowserLog,
  type Build,
  type ChangeSettings,
  type Settings,
  type SettingsTab,
} from "./settings";

export { gameChoices } from "./planner/planner-bar";

export interface PlannerPageProps {
  game: GladeGame;
  planner: GamePlanner;
  games: readonly GladeGame[];
  /** Auto (the window's size decides) or a layout Settings forces. */
  layout?: LayoutSetting;
  settings: Settings;
  onSettings: ChangeSettings;
  /** Which Glade this is, for Settings → Debugging and About. */
  build: Build;
  /** Who is logged in; null while nobody is. */
  account: Account | null;
  /** This browser's log, for Settings → Debugging. */
  log: BrowserLog;
  /** Makes the bridge to the editor worker, where the real map lives. */
  openEditor: OpenEditor;
  /** Where each map is kept on this device. */
  maps: MapStore;
  /** Where a map that couldn't be kept or read is logged. */
  onError: (error: GladeError) => void;
  /** Where the planner's actions log, with their ids. */
  actions: ActionLog;
}

/**
 * Whether the Settings window is open, and on which tab. The tab stays chosen while the page is
 * open, so Settings opens where it was left; `open` can choose another.
 */
function useSettingsWindow() {
  const [isOpen, onOpenChange] = useState(false);
  const [tab, onTab] = useState<SettingsTab>("account");
  const open = (on?: SettingsTab) => {
    if (on) onTab(on);
    onOpenChange(true);
  };
  return { open, window: { isOpen, onOpenChange, tab, onTab } };
}

/** The Settings window over the planner, in the game's look; closing it gives focus to the Menu. */
function PageSettings(
  props: PlannerPageProps & {
    state: ReturnType<typeof useSettingsWindow>["window"];
    menuAnchor: RefObject<HTMLSpanElement | null>;
  },
) {
  const { game, menuAnchor } = props;
  return (
    <SettingsWindow
      {...props.state}
      settings={props.settings}
      onChange={props.onSettings}
      build={props.build}
      theme={game.theme ?? gladeTheme}
      account={props.account}
      log={props.log}
      gameTitle={game.title}
      returnFocus={() => menuAnchor.current?.querySelector("button") ?? null}
    />
  );
}

/** The item drawer's categories and cards, in a mode that has the drawer; else none. */
function drawerOf(planner: GamePlanner, mode: ModeDef | undefined) {
  return mode?.drawer ? planner.drawer : undefined;
}

/** The palette's swatches, in a mode that has the palette; else none. */
function paletteOf(planner: GamePlanner, mode: ModeDef | undefined) {
  return mode?.palette ? planner.palette : undefined;
}

/** The desktop's first panel: the item drawer, or the palette, in a mode that has one. */
function firstPanel(
  mode: ModeDef | undefined,
  drawer: { detail: string; content: ReactNode } | undefined,
  palette: { detail?: string; content: ReactNode } | undefined,
) {
  if (!mode) return undefined;
  if (drawer) return { title: mode.label, ...drawer, grow: true };
  if (palette) return { title: mode.label, ...palette };
  return undefined;
}

/**
 * The phone's toolbox sheet: open or closed, and on its top line the tool in hand, or the item
 * count in a mode with the drawer.
 */
function toolboxSheet(plan: ReturnType<typeof usePlanner>, drawer: GamePlanner["drawer"]) {
  const view = drawerView(plan.state, plan.state.mode);
  return {
    open: plan.state.sheetOpen,
    onOpenChange: (open: boolean) => plan.dispatch({ type: "sheet", open }),
    detail: drawer
      ? drawerCount(drawer.items, drawer.categories, view)
      : toolInHandName(plan.state),
  };
}

export function PlannerPage(props: PlannerPageProps) {
  const { game, planner, games, layout, settings } = props;
  const settingsWindow = useSettingsWindow();
  // The element round the Menu button (the panel's or the rail's, whichever shows).
  const menuAnchor = useRef<HTMLSpanElement>(null);
  const viewport = useRef<Viewport | null>(null);
  const itemDrawer = useRef<ItemDrawerHandle>(null);
  const problemsChip = useRef<ProblemsChipHandle>(null);
  const fit = () => viewport.current?.fit();
  const northUp = () => viewport.current?.northUp();
  // `/`: the search, in the phone's sheet or the Items panel, opening either if it is closed.
  const search = () => {
    if (plan.screen === "phone") {
      if (!plan.state.sheetOpen) plan.dispatch({ type: "sheet", open: true });
    } else {
      plan.dispatch({ type: "fold", panel: "first", open: true });
    }
    itemDrawer.current?.openSearch();
  };
  const { doc, failed, editor, saving } = useMapCopy(
    props.openEditor,
    planner,
    props.maps,
    props.onError,
  );
  const problems = useProblems(planner, saving);
  // The keys need the selection, which needs the planner's state: they read it when a key comes.
  const selection = useRef<Selecting | null>(null);
  const clearSelection = () => selection.current?.clear();
  const hasSelection = () => selection.current?.has() ?? false;
  // The keys reach Undo and Redo once the page has rendered.
  const undo = () => history.onUndo();
  const redo = () => history.onRedo();
  const plan = usePlanner(planner, layout, {
    fit,
    northUp,
    clearSelection,
    hasSelection,
    search,
    problems: () => problemsChip.current?.openAtNewest(),
    undo,
    redo,
    selectionCommand: (command) => selection.current?.command(command, "key"),
  });
  const placing = usePlacing({
    planner,
    plan,
    doc,
    editor,
    actions: props.actions,
    viewport,
    onRefused: problems.refused,
  });
  const selecting = useSelecting({
    planner,
    plan,
    doc,
    editor,
    actions: props.actions,
    viewport,
    onRefused: problems.refused,
  });
  const moving = useMoving({
    planner,
    plan,
    doc,
    editor,
    actions: props.actions,
    viewport,
    selecting,
    onRefused: problems.refused,
  });
  const painting = usePainting({
    planner,
    plan,
    doc,
    editor,
    actions: props.actions,
    viewport,
    onRefused: problems.refused,
    onNote: problems.note,
  });
  const shaping = useShaping({
    planner,
    plan,
    editor,
    actions: props.actions,
    viewport,
    selecting,
  });
  const history = useUndo(editor, planner, plan);
  useEffect(() => {
    selection.current = selecting;
  });
  const mode = planner.modes.find((m) => m.id === plan.state.mode);
  const phone = plan.screen === "phone";
  const drawer = drawerOf(planner, mode);
  const view = drawerView(plan.state, plan.state.mode);
  const palette = paletteOf(planner, mode);
  const picked = palette && pickedSwatch(palette.swatches, plan.state.palettes[plan.state.mode]);
  const paletteHere = palette && (
    <Palette
      label={palette.label}
      swatches={palette.swatches}
      value={picked?.id}
      onChange={(pick) => plan.dispatch({ type: "palette", mode: plan.state.mode, pick })}
    />
  );
  const itemDrawerHere = drawer && (
    <ItemDrawer
      ref={itemDrawer}
      items={drawer.items}
      categories={drawer.categories}
      view={view}
      onView={(change) => plan.dispatch({ type: "drawer", mode: plan.state.mode, change })}
      phone={phone}
      panel={!phone}
      inHand={plan.state.tool === "place" ? plan.state.card : null}
      onCard={(card) => plan.dispatch({ type: "card", card })}
    />
  );
  const problemsChipHere = (
    <ProblemsChip
      ref={problemsChip}
      problems={problems.problems}
      onDismiss={problems.dismiss}
      onDismissAll={problems.dismissAll}
      phone={phone}
    />
  );
  const saveStatus = (
    <SaveStatus
      state={saving.state}
      where="on this device"
      onRetry={saving.retry}
      compact={phone}
    />
  );
  const card = plan.state.card;
  const cardName = card ? planner.drawer?.items.find((i) => i.id === card)?.name : undefined;
  useEffect(() => {
    document.title = `${game.title} planner · Glade`;
  }, [game.title]);
  return (
    <main>
      <h1 className="glade-visually-hidden">{game.title} planner</h1>
      <PlannerLayout
        preview={plan.state.preview}
        phone={phone}
        sheetOpen={plan.state.sheetOpen}
        bar={
          <PlannerBar
            game={game}
            games={games}
            planner={planner}
            plan={plan}
            mapName={doc?.name ?? planner.name}
            account={props.account}
            menuAnchor={menuAnchor}
            onSettings={() => settingsWindow.open()}
            onProfile={() => settingsWindow.open("account")}
            onClearSelection={clearSelection}
            history={history}
            save={phone ? undefined : saveStatus}
            problems={phone ? undefined : problemsChipHere}
          />
        }
        rail={!phone && <ToolRail state={plan.state} dispatch={plan.dispatch} mode={mode} />}
        options={
          !phone && (
            <OptionsBar
              state={plan.state}
              dispatch={plan.dispatch}
              onClearSelection={clearSelection}
              cardName={cardName}
            />
          )
        }
        panels={
          !phone && (
            <StudioPanels
              state={plan.state}
              dispatch={plan.dispatch}
              mode={mode}
              folded={plan.screen === "tablet"}
              first={firstPanel(
                mode,
                drawer && {
                  detail: drawerCount(drawer.items, drawer.categories, view),
                  content: itemDrawerHere,
                },
                palette && { detail: picked?.name, content: paletteHere },
              )}
              layers={planner.layers}
              time={plan.time}
            />
          )
        }
        viewport={
          <PlannerMap
            title={game.title}
            planner={planner}
            doc={doc}
            failed={failed}
            plan={plan}
            showFps={settings.showFps}
            showCoords={settings.showCoords}
            reduceMotion={settings.reduceMotion}
            onViewport={(vp) => (viewport.current = vp)}
            onFit={fit}
            onNorthUp={northUp}
            phone={phone}
            placing={placing}
            moving={moving}
            painting={painting}
            shaping={shaping}
            problems={phone ? problemsChipHere : undefined}
            selecting={selecting}
            history={history}
            saveStatus={phone ? saveStatus : undefined}
          />
        }
        toolbox={
          phone ? (
            <Toolbox mode={mode} sheet={toolboxSheet(plan, drawer)}>
              {itemDrawerHere}
            </Toolbox>
          ) : undefined
        }
      />
      <PageSettings {...props} state={settingsWindow.window} menuAnchor={menuAnchor} />
    </main>
  );
}
