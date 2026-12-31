"use client";

import { X } from "lucide-react";
import {
  type ReactNode,
  type SyntheticEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { DragPiece } from "@/components/kit/motion";
import { PANEL_TITLE } from "@/components/kit/small-panel";
import { dismissToast, toast } from "@/components/kit/toast-store";
import { useFieldInSight } from "@/features/add-plan/field-in-sight";
import { useAboveKeyboard } from "@/features/add-plan/use-keyboard";
import { areaUnder } from "@/features/navigation/area-under";
import { cn } from "@/lib/utils";
import { watchTyping } from "./unsaved";
import { useKeysFirst } from "./use-keys-first";
import { hasClosed, useModal } from "./use-modal";

/**
 * Opens and closes a `SheetPanel`. Closing one with something typed in it and
 * not saved only puts it out of sight: it waits, and stands there as it was
 * left when it opens again. So a slip of the thumb loses nothing, and nobody
 * is asked whether they are sure.
 *
 *     const { isThere, open, panel } = usePanel();
 *     {isThere && <SheetPanel title="New trip" {...panel}>…</SheetPanel>}
 */
export function usePanel() {
  const [stands, setStands] = useState<"closed" | "open" | "waiting">("closed");
  const told = useRef<number>(undefined);
  const open = () => {
    setStands("open");
    // Opened again, it needs no telling that it waits.
    if (told.current !== undefined) dismissToast(told.current);
  };
  return {
    isThere: stands !== "closed",
    open,
    panel: {
      isOpen: stands === "open",
      onClose: (waits = false) => {
        setStands(waits ? "waiting" : "closed");
        if (waits) {
          told.current = toast("Not saved yet, but kept", {
            action: { label: "Go on", onClick: open },
          });
        }
      },
    },
  };
}

/**
 * A button that opens its children in a panel: a bottom sheet on phones, a
 * centred dialog on wider screens. The contents are only mounted while open,
 * or while they hold something not saved, so a long list of rows does not
 * carry a hidden form per row.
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
  const { isThere, open, panel } = usePanel();

  return (
    <>
      {piece ? (
        <DragPiece
          id={piece.id}
          type={piece.type}
          lift="hold"
          className={triggerClassName}
          aria-label={triggerLabel}
          onActivate={open}
        >
          {trigger}
        </DragPiece>
      ) : (
        <button
          type="button"
          id={triggerId}
          className={triggerClassName}
          aria-label={triggerLabel}
          onClick={open}
        >
          {trigger}
        </button>
      )}
      {isThere && (
        <SheetPanel title={title} {...panel}>
          {children}
        </SheetPanel>
      )}
    </>
  );
}

/**
 * The panel itself. It stands on a phone's keyboard while that is up, so what
 * is typed in and the button that saves stay in sight.
 *
 * With `usePanel` it keeps what was typed when it closes. Without it, it is
 * open for as long as it is rendered, for a screen where many things open the
 * same panel, so none of them has to hold it. That one cannot keep anything,
 * so with something typed and not saved, a tap beside it, Escape or the cross
 * asks first.
 */
export function SheetPanel({
  title,
  isOpen,
  isLong = false,
  onClose,
  children,
}: {
  title: string;
  /** Goes on for several screens, so its title and cross stay in sight. */
  isLong?: boolean;
  /** From `usePanel`: out of sight while false, with everything in it kept. */
  isOpen?: boolean;
  /** Told whether something typed is waiting in it to be saved. */
  onClose: (waits: boolean) => void;
  children: ReactNode;
}) {
  const dialog = useModal(isOpen);
  useAboveKeyboard(dialog, isOpen !== false);
  useFieldInSight(dialog, isOpen !== false);
  const keys = useKeysFirst();
  const name = useId();
  const waits = useRef(false);
  const typing = useRef<ReturnType<typeof watchTyping>>(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    if (!dialog.current) return;
    const watch = watchTyping(dialog.current);
    typing.current = watch;
    return watch.stop;
  }, [dialog]);

  function leave(event?: SyntheticEvent) {
    const isTyped = typing.current?.changed() ?? false;
    event?.preventDefault();
    if (isTyped && isOpen === undefined) {
      setAsking(true);
      return;
    }
    waits.current = isTyped;
    dialog.current?.close();
  }

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the click only closes on the backdrop; Escape closes a dialog natively
    <dialog
      ref={dialog}
      aria-labelledby={name}
      className="sheet text-left"
      data-stays-on-keys
      onClose={(event) => {
        if (!hasClosed(event)) return;
        onClose(waits.current);
        waits.current = false;
      }}
      // Escape, and the back gesture where a phone has one.
      onCancel={(event) => {
        if (event.target === event.currentTarget) leave(event);
      }}
      onPointerDownCapture={keys.look}
      onClick={(event) => {
        // A click on the dialog element itself is a click on the backdrop.
        if (event.target !== dialog.current || keys.wereUp()) return;
        const area = areaUnder(event);
        leave();
        // Not while it asks about what was typed.
        if (!event.currentTarget.open) area?.click();
      }}
    >
      <div className="p-5 sm:p-6">
        <header
          className={cn(
            "mb-4 flex items-center justify-between gap-4",
            isLong &&
              "sticky top-0 z-10 -mx-5 -mt-5 bg-card px-5 pt-5 pb-2 sm:-mx-6 sm:-mt-6 sm:px-6 sm:pt-6",
          )}
        >
          <h2 id={name} className={PANEL_TITLE}>
            {title}
          </h2>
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
                onClick={() => {
                  // Nor should it be there again the next time.
                  for (const form of dialog.current?.querySelectorAll("form") ??
                    []) {
                    form.reset();
                  }
                  dialog.current?.close();
                }}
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
