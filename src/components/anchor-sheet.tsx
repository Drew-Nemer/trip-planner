"use client";

import { type ReactNode, useEffect, useState } from "react";
import { SheetPanel } from "./sheet";

/**
 * A button that opens a panel, and a panel with an address: a link that ends
 * in `#id` arrives with it open, such as the way back from signing in at
 * Google. Closing it takes the ending off again, so a refresh stays closed.
 */
export function AnchorSheet({
  id,
  title,
  trigger,
  triggerClassName,
  triggerLabel,
  children,
}: {
  id: string;
  title: string;
  trigger: ReactNode;
  triggerClassName?: string;
  /** Accessible name for the trigger when its content is not text. */
  triggerLabel?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const follow = () => {
      if (window.location.hash === `#${id}`) setOpen(true);
    };
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, [id]);

  function close() {
    setOpen(false);
    const { hash, pathname, search } = window.location;
    if (hash === `#${id}`) {
      window.history.replaceState(null, "", pathname + search);
    }
  }

  return (
    <>
      <button
        type="button"
        id={id}
        className={triggerClassName}
        aria-label={triggerLabel}
        onClick={() => setOpen(true)}
      >
        {trigger}
      </button>
      {open && (
        <SheetPanel title={title} onClose={close}>
          {children}
        </SheetPanel>
      )}
    </>
  );
}
