// The planner page and its editor worker, with real workers: the page has no map until the worker
// has made one and sent it, a worker that is killed is replaced while the map stays on screen,
// and a browser that can't start a worker gets a calm line in the map's place. On the test game's
// sheet, which has only a plan, so nothing here waits for 3D.

import type { GladeError } from "@glade/errors";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor } from "storybook/test";
import type { ApiClient } from "../platform/api-client";
import {
  browserEditor,
  spawnEditorWorker,
  type EditorBridge,
  type EditorWorker,
  type OpenEditor,
} from "../platform/editor-bridge";
import { App } from "./app";
import { memoryHistory } from "./routes";

/** The planner never asks the server anything yet. */
const api: ApiClient = { getJson: () => new Promise(() => {}) };

const meta = {
  title: "Glade/Web app/Editor worker",
  component: App,
  args: {
    api,
    history: memoryHistory("/_fixture/planner?map=sheet"),
    onError: fn(),
    layout: "desktop",
  },
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof App>;

export default meta;
type Story = StoryObj<typeof meta>;

const MAP = { name: "Test game map, new and empty" };

/** Real bridges to real workers, kept so a story can look at them and at their workers. */
function realEditors(onError: (error: GladeError) => void) {
  const bridges: EditorBridge[] = [];
  const workers: EditorWorker[] = [];
  const open: OpenEditor = () => {
    const bridge = browserEditor(window, onError, () => {
      const worker = spawnEditorWorker();
      workers.push(worker);
      return worker;
    });
    bridges.push(bridge);
    return bridge;
  };
  return { open, bridges, workers };
}

/** The codes of the errors the app was told of. */
const codesOf = (onError: unknown) =>
  (onError as ReturnType<typeof fn>).mock.calls.map(([error]) => (error as GladeError).code);

/**
 * The page asks the worker for a new map and draws the copy that comes back. Here the request is
 * held back first: with no answer there is no map, only the controls round it.
 */
export const MapComesFromTheWorker: Story = {
  play: async ({ mount, args }) => {
    const real = realEditors(args.onError);
    let letGo = () => {};
    const held = new Promise<void>((done) => (letGo = done));
    const open: OpenEditor = () => {
      const bridge = real.open();
      const load: EditorBridge["load"] = async (source, catalog) => {
        await held;
        return bridge.load(source, catalog);
      };
      return { ...bridge, load };
    };
    const canvas = await mount(<App {...args} openEditor={open} />);
    await expect(
      await canvas.findByRole("button", { name: "Game: Test game. Switch game" }),
    ).toBeVisible();
    await expect(canvas.queryByRole("img", MAP)).toBeNull();
    await expect(real.bridges[0].doc()).toBeNull();
    await expect(real.workers).toHaveLength(0);

    letGo();
    const map = await canvas.findByRole("img", MAP);
    await expect(map).toBeVisible();
    await expect(map.parentElement?.closest("[aria-busy]")).toHaveAttribute("aria-busy", "false");
    // The map the page draws is the bridge's copy of the one the worker made: read-only.
    const copy = real.bridges[0].doc();
    await expect(copy).toMatchObject({ game: "_fixture", map: "sheet", name: "Sheet" });
    await expect(Object.isFrozen(copy)).toBe(true);
    await expect(real.workers).toHaveLength(1);
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/**
 * The worker is killed while the planner is open. Within about 10 s (a ping after 5 s of nothing
 * to do, then 5 s of silence) a new worker is running, loaded from the page's copy; the map never
 * leaves the screen, and GLD-WORKER-001 is logged.
 */
export const KilledWorkerIsReplaced: Story = {
  play: async ({ mount, args }) => {
    const real = realEditors(args.onError);
    const canvas = await mount(<App {...args} openEditor={real.open} />);
    const map = await canvas.findByRole("img", MAP);
    const [bridge] = real.bridges;
    const before = bridge.doc();
    await expect(before).not.toBeNull();

    real.workers[0].terminate();
    await waitFor(() => expect(bridge.restarts()).toBe(1), { timeout: 20_000 });
    await expect(codesOf(args.onError)).toEqual(["GLD-WORKER-001"]);
    await expect(real.workers).toHaveLength(2);
    // The map is as it was, and still the one on screen.
    await expect(bridge.doc()).toBe(before);
    await expect(canvas.getByRole("img", MAP)).toBe(map);
    await expect(map).toBeVisible();
    // The new worker answers, and its undo history is empty.
    await expect(await bridge.undo()).toEqual({ ok: true, value: null });
  },
};

/** A browser that can't start a worker: a line in the map's place, and the rest of the planner. */
export const MapCouldNotBeOpened: Story = {
  play: async ({ mount, args }) => {
    const open: OpenEditor = () =>
      browserEditor(window, args.onError, () => {
        throw new Error("no workers in this browser");
      });
    const canvas = await mount(<App {...args} openEditor={open} />);
    const alert = await canvas.findByRole("alert");
    await expect(alert).toHaveTextContent("Something went wrong. Your map is safe.");
    await expect(canvas.queryByRole("img", MAP)).toBeNull();
    await expect(canvas.getByRole("heading", { level: 2, name: /^Layers/ })).toBeVisible();
    await expect(codesOf(args.onError).at(-1)).toBe("GLD-WORKER-003");
  },
};
