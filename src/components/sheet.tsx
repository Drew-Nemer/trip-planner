"use client";

import { X } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { DragPiece } from "@/components/kit/motion";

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
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the click only closes on the backdrop; Escape closes a dialog natively
    <dialog
      ref={dialog}
      className="sheet text-left"
      onClose={(event) => {
        // React also reports the closing of a panel opened from this one.
        if (event.target === event.currentTarget) onClose();
      }}
      onClick={(event) => {
        // A click on the dialog element itself is a click on the backdrop.
        if (event.target === dialog.current) dialog.current.close();
      }}
    >
      <div className="p-5 sm:p-6">
        <header className="mb-4 flex items-center justify-between gap-4">
          <h2 className="font-display text-2xl">{title}</h2>
          <button
            type="button"
            aria-label="Close"
            className="-mr-2 grid size-11 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-line/50"
            onClick={() => dialog.current?.close()}
          >
            <X className="size-5" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
