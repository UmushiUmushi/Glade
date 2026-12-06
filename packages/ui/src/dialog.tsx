// Dialog: a window over the screen that asks for something (role="dialog"). From the design: a
// 400 px popup card over a dim backdrop, a title, and a round dark close button. Esc closes it,
// and focus stays inside until it does. Closing gives focus back to the button that opened it;
// a dialog opened from a menu row (which is gone by then) names the button to go back to.

import { useEffect, useRef, type ReactNode } from "react";
import { Dialog as AriaDialog, Heading, Modal, ModalOverlay } from "react-aria-components";
import { IconButton } from "./icon-button";
import "./dialog.css";

export interface DialogProps {
  title: string;
  /** A line under the title (the map's name). */
  subtitle?: string;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  children: ReactNode;
  /** Width in CSS pixels (the design uses 400). */
  width?: number;
  /** Width in interface pixels instead, for a window that grows with the interface size. */
  unitWidth?: number;
  /**
   * Where focus goes when it closes, for a dialog whose opener is gone by then (a row of a menu
   * that closed): the button that opened that menu.
   */
  returnFocus?: () => HTMLElement | null;
  /** Close by clicking the backdrop. Off for dialogs that guard unsaved work. */
  dismissable?: boolean;
}

/**
 * Gives focus to `returnFocus()` once the dialog has closed. It waits a frame: by then the dialog
 * has left the page and no longer holds focus inside itself.
 */
function useReturnFocus(isOpen: boolean, returnFocus: DialogProps["returnFocus"]) {
  const wasOpen = useRef(isOpen);
  const target = useRef(returnFocus);
  useEffect(() => {
    target.current = returnFocus;
  });
  useEffect(() => {
    const closed = wasOpen.current && !isOpen;
    wasOpen.current = isOpen;
    if (!closed) return;
    const frame = requestAnimationFrame(() => target.current?.()?.focus());
    return () => cancelAnimationFrame(frame);
  }, [isOpen]);
}

export function Dialog(props: DialogProps) {
  useReturnFocus(props.isOpen, props.returnFocus);
  const width = props.unitWidth ? `calc(${props.unitWidth} * var(--u))` : (props.width ?? 400);
  return (
    <ModalOverlay
      className="glade-dialog-backdrop"
      isOpen={props.isOpen}
      onOpenChange={props.onOpenChange}
      isDismissable={props.dismissable ?? true}
    >
      <Modal className="glade-dialog-modal" style={{ width }}>
        <AriaDialog className="glade-dialog">
          {({ close }) => (
            <>
              <div className="glade-dialog-head">
                <div className="glade-dialog-titles">
                  <Heading slot="title" className="glade-dialog-title">
                    {props.title}
                  </Heading>
                  {props.subtitle && (
                    <span className="glade-dialog-subtitle">{props.subtitle}</span>
                  )}
                </div>
                <IconButton label="Close" icon="close" variant="strong" size={36} onPress={close} />
              </div>
              {props.children}
            </>
          )}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}
