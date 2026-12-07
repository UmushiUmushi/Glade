// A flyout: a small popup beside a rail button with the panel controls the rail has no room for
// (docs/planner/screen.md, The rail), or under a button of the phone's top bar (Phone top bar). It
// opens after the pointer rests 300 ms on the button, or at once when the button is clicked,
// tapped or gets keyboard focus. The arrow towards it (right beside the rail, down under the bar)
// moves the keyboard into it; Esc closes it and puts the keyboard back on the button; it closes
// when the pointer and the keyboard have both left it and its button, and on a tap outside both.

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { Popover } from "react-aria-components";
import "./flyout.css";

export const FLYOUT_OPEN_MS = 300;
export const FLYOUT_CLOSE_MS = 250;

/** Whether a node is inside any of the given elements. */
const within = (node: EventTarget | null, ...els: (Element | null)[]) =>
  node instanceof Node && els.some((el) => el?.contains(node));

/** What a flyout's button and contents may do with it. */
export interface FlyoutControl {
  open: boolean;
  toggle: () => void;
  /** Opens it, or keeps it open. */
  show: () => void;
  /** Closes it, the keyboard going back to its button. */
  close: () => void;
}

/** Beside the button (the rail) or under it (the phone's top bar). */
type FlyoutPlacement = "end top" | "bottom start";

export interface FlyoutProps {
  /** Names the flyout's group for screen readers: "Selection options". */
  label: string;
  placement?: FlyoutPlacement;
  /** The rail button, given whether the flyout is open and ways to open and close it. */
  trigger: (flyout: FlyoutControl) => ReactNode;
  /** What it holds; a function is given ways to close it (a pick that closes the flyout). */
  children: ReactNode | ((flyout: FlyoutControl) => ReactNode);
}

/** Open or shut, now or after a pause; a newer wish replaces a waiting one. */
function useOpenLater() {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const later = useCallback((next: boolean, ms: number) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(next), ms);
  }, []);
  const now = useCallback((next: boolean) => later(next, 0), [later]);
  return { open, setOpen, later, now };
}

type OpenLater = ReturnType<typeof useOpenLater>;

/** The popup beside the button: its group, kept open while the pointer is over it. */
function FlyoutPanel(props: {
  label: string;
  placement: FlyoutPlacement;
  anchor: RefObject<HTMLSpanElement | null>;
  panel: RefObject<HTMLDivElement | null>;
  flyout: OpenLater;
  children: ReactNode;
}) {
  const { anchor, panel, flyout } = props;
  return (
    <Popover
      triggerRef={anchor}
      isOpen={flyout.open}
      onOpenChange={flyout.setOpen}
      isNonModal
      placement={props.placement}
      offset={8}
      className="glade-flyout"
    >
      <div
        ref={panel}
        role="group"
        aria-label={props.label}
        className="glade-flyout-body"
        onPointerEnter={byMouse(() => flyout.later(true, 0))}
        onPointerLeave={byMouse(() => flyout.later(false, FLYOUT_CLOSE_MS))}
        onBlur={(e) => {
          if (!within(e.relatedTarget, anchor.current, panel.current)) flyout.now(false);
        }}
        onKeyDown={(e) => {
          if (e.key !== "Escape") return;
          e.preventDefault();
          e.stopPropagation();
          flyout.setOpen(false);
          anchor.current?.querySelector<HTMLElement>("button")?.focus();
        }}
      >
        {props.children}
      </div>
    </Popover>
  );
}

/**
 * A hover handler for a mouse only. After a tap a phone sends made-up mouse events, and the
 * "mouse left" one would close the flyout the tap just opened.
 */
function byMouse(run: () => void) {
  return (e: ReactPointerEvent<HTMLElement>) => {
    if (e.pointerType === "mouse") run();
  };
}

/** A tap (or a click) outside the flyout and its button closes it: a phone may keep the focus. */
function useCloseOnTapOutside(
  open: boolean,
  anchor: RefObject<HTMLElement | null>,
  panel: RefObject<HTMLElement | null>,
  now: (next: boolean) => void,
) {
  useEffect(() => {
    if (!open) return;
    const doc = anchor.current?.ownerDocument ?? document;
    const onDown = (e: PointerEvent) => {
      if (!within(e.target, anchor.current, panel.current)) now(false);
    };
    doc.addEventListener("pointerdown", onDown, true);
    return () => doc.removeEventListener("pointerdown", onDown, true);
  }, [open, anchor, panel, now]);
}

/**
 * The arrow towards the flyout (right beside the rail, down under the top bar) opens it and takes
 * the keyboard in; Esc shuts it.
 */
function useFlyoutKeys(
  placement: FlyoutPlacement,
  flyout: ReturnType<typeof useOpenLater>,
  panel: RefObject<HTMLDivElement | null>,
) {
  const inKey = placement === "end top" ? "ArrowRight" : "ArrowDown";
  const { open, setOpen, now } = flyout;
  return useCallback(
    (e: KeyboardEvent<HTMLElement>) => {
      if (e.key === inKey) {
        e.preventDefault();
        setOpen(true);
        requestAnimationFrame(() =>
          panel.current
            ?.querySelector<HTMLElement>(
              "button:not([disabled]), input:not([disabled]), [tabindex='0']",
            )
            ?.focus(),
        );
      } else if (e.key === "Escape" && open) {
        e.preventDefault();
        now(false);
      }
    },
    [inKey, open, setOpen, now, panel],
  );
}

export function Flyout({ label, placement = "end top", trigger, children }: FlyoutProps) {
  const anchor = useRef<HTMLSpanElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const flyout = useOpenLater();
  const { open, setOpen, later, now } = flyout;
  // The button's element, for `close` (refs can't be read while rendering the button).
  const [anchorEl, setAnchorEl] = useState<HTMLSpanElement | null>(null);
  const anchorRef = useCallback((el: HTMLSpanElement | null) => {
    anchor.current = el;
    setAnchorEl(el);
  }, []);
  useCloseOnTapOutside(open, anchor, panel, now);
  const onKeyDown = useFlyoutKeys(placement, flyout, panel);
  const control: FlyoutControl = {
    open,
    toggle: () => setOpen((o) => !o),
    show: () => now(true),
    close: () => {
      // The keyboard goes back to the button (opening the flyout on it), then it closes.
      if (anchorEl && !anchorEl.contains(anchorEl.ownerDocument.activeElement)) {
        anchorEl.querySelector<HTMLElement>("button")?.focus();
      }
      now(false);
    },
  };
  return (
    <>
      <span
        ref={anchorRef}
        className="glade-flyout-anchor"
        onPointerEnter={byMouse(() => later(true, FLYOUT_OPEN_MS))}
        onPointerLeave={byMouse(() => later(false, FLYOUT_CLOSE_MS))}
        onFocus={(e) => {
          // Focus coming back from the flyout (after Esc) leaves it shut.
          if (!within(e.relatedTarget, panel.current)) now(true);
        }}
        onBlur={(e) => {
          if (!within(e.relatedTarget, anchor.current, panel.current)) now(false);
        }}
        onKeyDown={onKeyDown}
      >
        {trigger(control)}
      </span>
      <FlyoutPanel
        label={label}
        placement={placement}
        anchor={anchor}
        panel={panel}
        flyout={flyout}
      >
        {typeof children === "function" ? children(control) : children}
      </FlyoutPanel>
    </>
  );
}
