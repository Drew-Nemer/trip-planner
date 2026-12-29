"use client";

import { X } from "lucide-react";
import {
  type ReactNode,
  type SyntheticEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { DragPiece } from "@/components/kit/motion";
import { watchTyping } from "./unsaved";
import { hasClosed, useModal } from "./use-modal";

/**
 * A button that opens its children in a panel: a bottom sheet on phones, a
 * centred dialog on wider screens. The contents are only mounted while open,
 * so a long list of rows does not carry a hidden form per row.
 */
export function Sheet({
  title,
  trigger,
  triggerClassName,
  triggerLabel,
  triggerId,
  piece,
  children,
}: {
  title: string;
  trigger: ReactNode;
  triggerClassName?: string;
  /** Accessible name for the trigger when its content is not text. */
  triggerLabel?: string;
  /** Lets another control open the panel by clicking this trigger. */
  triggerId?: string;
  /**
   * Makes the trigger something to pick up as well: press and hold it, or
   * drag it with a mouse, and drop it on a target of the `DragArea` around
   * it. A tap still opens the panel.
   */
  piece?: { id: string; type?: string };
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      {piece ? (
        <DragPiece
          id={piece.id}
          type={piece.type}
          lift="hold"
          className={triggerClassName}
          aria-label={triggerLabel}
          onActivate={() => setOpen(true)}
        >
          {trigger}
        </DragPiece>
      ) : (
        <button
          type="button"
          id={triggerId}
          className={triggerClassName}
          aria-label={triggerLabel}
          onClick={() => setOpen(true)}
        >
          {trigger}
        </button>
      )}
      {open && (
        <SheetPanel title={title} onClose={() => setOpen(false)}>
          {children}
        </SheetPanel>
      )}
    </>
  );
}

/**
 * The panel itself, open for as long as it is rendered. For a screen where
 * many things open the same panel, so none of them has to hold it.
 *
 * It closes at once when nothing would be lost. With something typed and not
 * saved, a tap beside it, Escape or the cross asks first.
 */
export function SheetPanel({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useModal();
  const typing = useRef<ReturnType<typeof watchTyping>>(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    if (!dialog.current) return;
    const watch = watchTyping(dialog.current);
    typing.current = watch;
    return watch.stop;
  }, [dialog]);

  function leave(event?: SyntheticEvent) {
    if (typing.current?.changed()) {
      event?.preventDefault();
      setAsking(true);
    } else {
      dialog.current?.close();
    }
  }

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the click only closes on the backdrop; Escape closes a dialog natively
    <dialog
      ref={dialog}
      className="sheet text-left"
      onClose={(event) => {
        if (hasClosed(event)) onClose();
      }}
      // Escape, and the back gesture where a phone has one.
      onCancel={(event) => {
        if (event.target === event.currentTarget) leave(event);
      }}
      onClick={(event) => {
        // A click on the dialog element itself is a click on the backdrop.
        if (event.target === dialog.current) leave();
      }}
    >
      <div className="p-5 sm:p-6">
        <header className="mb-4 flex items-center justify-between gap-4">
          <h2 className="font-display text-2xl">{title}</h2>
          <button
            type="button"
            aria-label="Close"
            className="btn-icon btn-quiet -mr-1 sm:-mr-2"
            onClick={() => leave()}
          >
            <X className="size-5" />
          </button>
        </header>
        {children}
        {asking && (
          <div
            role="alertdialog"
            aria-label="Close without saving?"
            className="sticky bottom-0 -mx-5 mt-5 -mb-5 border-t border-border bg-card p-5 sm:-mx-6 sm:-mb-6 sm:px-6"
          >
            <p className="font-semibold">What you typed isn’t saved yet.</p>
            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                className="btn btn-quiet"
                onClick={() => dialog.current?.close()}
              >
                Close anyway
              </button>
              <button
                type="button"
                // biome-ignore lint/a11y/noAutofocus: the safe answer, right after the question
                autoFocus
                className="btn btn-primary"
                onClick={() => setAsking(false)}
              >
                Keep editing
              </button>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
