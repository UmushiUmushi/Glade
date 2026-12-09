// The problems chip and its tray (docs/planner/screen.md, Problems), at the top right of the map,
// left of the viewport menu. The chip is an alert disc and the number of messages; it is hidden
// when there are none. A new message shows on the chip, which widens with its title, and closes by
// itself after 8 seconds; the pointer or the keyboard on the chip pause the 8 seconds (Q-37).
// Nothing counts down. The message then waits in the tray. A click on the chip (or F8, through
// `openAtNewest`) drops the tray down under it: "Problems", **Dismiss all** and a close X at the
// top, then each message with Details (its explanation and fix tip) and Dismiss. F8 also puts the
// keyboard on the newest message; Esc closes the tray. Screen readers hear each new message
// politely, and the chip's name reads the newest title and the count. On a phone the chip sits
// left of the viewport menu's column and the tray is as wide as the map allows.

import { Icon, Tooltip } from "@glade/ui";
import {
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
  type RefObject,
} from "react";
import { Button as AriaButton } from "react-aria-components";
import {
  chipName,
  messageTimer,
  timesText,
  type ProblemMessage,
  type Problems,
  type Timers,
} from "./problems";
import "./problems-chip.css";

export interface ProblemsChipHandle {
  /** F8: opens the tray and puts the keyboard on the newest message. Nothing without messages. */
  openAtNewest(): void;
}

export interface ProblemsChipProps {
  problems: Problems;
  onDismiss: (ruleId: string) => void;
  onDismissAll: () => void;
  /** The phone's place, left of the viewport menu's column. */
  phone?: boolean;
  /** The clock the 8 seconds run on: the browser's, unless a test gives its own. */
  timers?: Timers;
  ref?: Ref<ProblemsChipHandle>;
}

const BROWSER_TIMERS: Timers = {
  set: (run, ms) => setTimeout(run, ms),
  clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
  now: () => performance.now(),
};

/** Whether a key went to a menu or a window other than the tray: then its Esc is theirs. */
function inOtherPopup(target: EventTarget | null, tray: Element | null): boolean {
  if (!(target instanceof Element)) return false;
  const popup = target.closest('[role="dialog"], [role="menu"], [role="listbox"]');
  return popup !== null && popup !== tray;
}

/** Whether an element shows its focus ring: the keyboard brought the focus, not a click. */
function focusVisible(el: Element): boolean {
  try {
    return el.matches(":focus-visible");
  } catch {
    return true;
  }
}

type MessageTimer = ReturnType<typeof messageTimer>;

/**
 * The newest message showing on the chip: shown when one arrives, closed by itself after 8 seconds,
 * held while the pointer or the keyboard is on the chip. Arrivals up to `closed` have closed, or
 * came before the chip was drawn (in Preview, say), so they don't show again; `closeAll` closes
 * them all (the tray opened or closed: they were seen there).
 */
function useShowing(problems: Problems, open: boolean, timers: Timers) {
  const { arrivals } = problems;
  const [closed, setClosed] = useState(arrivals);
  const latest = useRef(arrivals);
  const holds = useRef(new Set<string>());
  const timer = useRef<MessageTimer | null>(null);
  const fresh = arrivals > closed;
  useEffect(() => {
    latest.current = arrivals;
  }, [arrivals]);
  useEffect(() => {
    const made = messageTimer(() => setClosed(latest.current), timers);
    timer.current = made;
    return () => {
      made.stop();
      timer.current = null;
    };
  }, [timers]);
  // Each arrival starts the 8 seconds again.
  useEffect(() => {
    if (fresh && !open) timer.current?.show();
  }, [arrivals, fresh, open]);
  return {
    showing: fresh && !open && problems.messages.length > 0,
    closeAll: () => {
      timer.current?.stop();
      setClosed(arrivals);
    },
    hold: (by: string, on: boolean) => {
      if (on) holds.current.add(by);
      else holds.current.delete(by);
      if (holds.current.size > 0) timer.current?.hold();
      else timer.current?.release();
    },
  };
}

/** A round icon button in the tray, with its name as a tooltip. */
function TrayButton(props: {
  label: string;
  icon: "chevron-down" | "chevron-up" | "close";
  expanded?: boolean;
  controls?: string;
  className?: string;
  onPress: () => void;
}) {
  return (
    <Tooltip text={props.label} placement="bottom">
      <AriaButton
        className={props.className ?? "glade-problems-icon"}
        aria-label={props.label}
        aria-expanded={props.expanded}
        aria-controls={props.controls}
        onPress={props.onPress}
      >
        <Icon id={props.icon} size={props.icon === "close" ? 14 : 16} strokeWidth={3} />
      </AriaButton>
    </Tooltip>
  );
}

/** One message in the tray: its alert disc and title ("×3" for a repeat), Details and Dismiss. */
function Message(props: {
  message: ProblemMessage;
  details: boolean;
  onDetails: () => void;
  onDismiss: () => void;
}) {
  const { message, details } = props;
  const id = useId();
  return (
    <li
      className="glade-problems-message"
      data-rule={message.ruleId}
      data-details={details ? "" : undefined}
      tabIndex={-1}
      aria-label={timesText(message)}
    >
      <div className="glade-problems-row">
        <span className="glade-problems-disc" aria-hidden="true">
          <Icon id="alert" size={15} strokeWidth={3} />
        </span>
        <span className="glade-problems-name">
          {message.title}
          {message.count > 1 && (
            <>
              <span className="glade-problems-times" aria-hidden="true">
                ×{message.count}
              </span>
              <span className="glade-visually-hidden">, {message.count} times</span>
            </>
          )}
        </span>
        <TrayButton
          label="Details"
          icon={details ? "chevron-up" : "chevron-down"}
          expanded={details}
          controls={details ? `${id}-details` : undefined}
          onPress={props.onDetails}
        />
        <TrayButton label="Dismiss" icon="close" onPress={props.onDismiss} />
      </div>
      {details && (
        <p id={`${id}-details`} className="glade-problems-details">
          <span className="glade-problems-explanation">{message.explanation}</span>{" "}
          <span className="glade-problems-fix">{message.fix}</span>
        </p>
      )}
    </li>
  );
}

/** Where the keyboard goes once the screen has followed: a message, the chip, or after it. */
type FocusTarget = { message: string } | "chip" | "after";

/** Puts the keyboard on `target`, inside the chip's root. */
function focusOn(root: HTMLElement, chip: HTMLElement | null, target: FocusTarget) {
  if (target === "chip") {
    chip?.focus();
  } else if (target === "after") {
    // The control after the chip: the viewport menu's first button, or its folded tag.
    const after = root.nextElementSibling;
    const control = after?.matches("button") ? after : after?.querySelector("button");
    if (control instanceof HTMLElement) control.focus();
  } else {
    const rule = CSS.escape(target.message);
    root.querySelector<HTMLElement>(`.glade-problems-message[data-rule="${rule}"]`)?.focus();
  }
}

/**
 * Where the keyboard goes next: called while handling a change, it moves the keyboard there once
 * the screen has followed.
 */
function useFocusLater(root: RefObject<HTMLElement | null>, chip: RefObject<HTMLElement | null>) {
  const next = useRef<FocusTarget | null>(null);
  useEffect(() => {
    const target = next.current;
    next.current = null;
    if (target && root.current) focusOn(root.current, chip.current, target);
  });
  return (target: FocusTarget) => {
    next.current = target;
  };
}

/**
 * While `open`, Esc anywhere (but in a menu or a window of its own) runs `onEscape` before the
 * planner hears it: what is open closes first. Returns the ref for the tray.
 */
function useEscape(open: boolean, onEscape: () => void) {
  const tray = useRef<HTMLDivElement>(null);
  const latest = useRef(onEscape);
  useEffect(() => {
    latest.current = onEscape;
  });
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || inOtherPopup(e.target, tray.current)) return;
      e.preventDefault();
      e.stopPropagation();
      latest.current();
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [open]);
  return tray;
}

/** The tray under the chip: "Problems", Dismiss all and Close at the top, then each message. */
function Tray({
  messages,
  onDismiss,
  onDismissAll,
  onClose,
  ref,
}: {
  messages: readonly ProblemMessage[];
  onDismiss: (ruleId: string) => void;
  onDismissAll: () => void;
  onClose: () => void;
  ref: Ref<HTMLDivElement>;
}) {
  const [details, setDetails] = useState<ReadonlySet<string>>(new Set());
  const toggleDetails = (ruleId: string) =>
    setDetails((now) => {
      const next = new Set(now);
      if (!next.delete(ruleId)) next.add(ruleId);
      return next;
    });
  return (
    <div ref={ref} role="dialog" aria-label="Problems" className="glade-problems-tray">
      <div className="glade-problems-head">
        <span className="glade-problems-heading" aria-hidden="true">
          Problems
        </span>
        <div className="glade-problems-actions">
          <AriaButton className="glade-problems-all" onPress={onDismissAll}>
            Dismiss all
          </AriaButton>
          <TrayButton
            label="Close"
            icon="close"
            className="glade-problems-close"
            onPress={onClose}
          />
        </div>
      </div>
      <ul className="glade-problems-list">
        {messages.map((m) => (
          <Message
            key={m.ruleId}
            message={m}
            details={details.has(m.ruleId)}
            onDetails={() => toggleDetails(m.ruleId)}
            onDismiss={() => onDismiss(m.ruleId)}
          />
        ))}
      </ul>
    </div>
  );
}

/**
 * What screen readers hear: each new message, politely. Only an arrival is news, not what came
 * before the chip was drawn; a trailing space on every other one makes the same words twice a
 * change, so they are read again.
 */
function useArrivalWords(problems: Problems): string {
  const [drawnAt] = useState(problems.arrivals);
  if (problems.arrivals <= drawnAt) return "";
  return problems.heard + (problems.arrivals % 2 ? "" : "\u00a0");
}

/** The chip: the alert disc, the newest title while it shows, and the number of messages. */
function Chip({
  problems,
  showing,
  open,
  hold,
  onPress,
  ref,
}: {
  problems: Problems;
  showing: boolean;
  open: boolean;
  /** The pointer or the keyboard came onto the chip (true) or left it (false). */
  hold: (by: "pointer" | "keyboard", on: boolean) => void;
  onPress: () => void;
  ref: Ref<HTMLButtonElement>;
}) {
  const { messages } = problems;
  return (
    <AriaButton
      ref={ref}
      className="glade-problems-chip"
      data-showing={showing ? "" : undefined}
      data-open={open ? "" : undefined}
      aria-label={chipName(problems, { showing, open })}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-keyshortcuts="F8"
      onPress={onPress}
      onHoverStart={() => hold("pointer", true)}
      onHoverEnd={() => hold("pointer", false)}
      onFocus={(e) => hold("keyboard", focusVisible(e.target))}
      onBlur={() => hold("keyboard", false)}
    >
      <span className="glade-problems-disc" aria-hidden="true">
        <Icon id="alert" size={15} strokeWidth={3} />
      </span>
      <span className="glade-problems-peek" aria-hidden="true">
        {messages[0]?.title}
      </span>
      <span className="glade-problems-count" aria-hidden="true">
        {messages.length}
      </span>
    </AriaButton>
  );
}

export function ProblemsChip(props: ProblemsChipProps) {
  const { problems, phone, ref } = props;
  const { messages } = problems;
  const [isOpen, setOpen] = useState(false);
  const open = isOpen && messages.length > 0; // An empty tray is closed: the chip is gone.
  const { showing, closeAll, hold } = useShowing(problems, open, props.timers ?? BROWSER_TIMERS);
  const words = useArrivalWords(problems);
  const root = useRef<HTMLDivElement>(null);
  const chip = useRef<HTMLButtonElement>(null);
  const focusLater = useFocusLater(root, chip);
  const keyboardInside = () => !!root.current?.contains(root.current.ownerDocument.activeElement);
  const setTray = (on: boolean, focus?: FocusTarget) => {
    setOpen(on);
    closeAll();
    if (focus) focusLater(focus);
  };
  useImperativeHandle(ref, () => ({
    openAtNewest() {
      if (messages.length > 0) setTray(true, { message: messages[0].ruleId });
    },
  }));
  const tray = useEscape(open, () => setTray(false, keyboardInside() ? "chip" : undefined));
  const dismiss = (ruleId: string) => {
    const at = messages.findIndex((m) => m.ruleId === ruleId);
    const next = messages[at + 1] ?? messages[at - 1];
    if (keyboardInside()) focusLater(next ? { message: next.ruleId } : "after");
    if (!next) setOpen(false);
    props.onDismiss(ruleId);
  };
  const dismissAll = () => {
    setTray(false, keyboardInside() ? "after" : undefined);
    props.onDismissAll();
  };

  return (
    <div ref={root} className="glade-problems" data-phone={phone ? "" : undefined}>
      {messages.length > 0 && (
        <Chip
          ref={chip}
          problems={problems}
          showing={showing}
          open={open}
          hold={hold}
          onPress={() => setTray(!open)}
        />
      )}
      <span role="status" className="glade-visually-hidden">
        {words}
      </span>
      {open && (
        <Tray
          ref={tray}
          messages={messages}
          onDismiss={dismiss}
          onDismissAll={dismissAll}
          onClose={() => setTray(false, "chip")}
        />
      )}
    </div>
  );
}
