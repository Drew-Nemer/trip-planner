"use client";

import { type ReactNode, useEffect, useState } from "react";
import { PANEL_TITLE, SmallPanel } from "./kit/small-panel";

/**
 * A button that opens a panel, and a panel with an address: a link that ends
 * in `#id` arrives with it open, such as the way back from signing in at
 * Google. Closing it takes the ending off again, so a refresh stays closed.
 */
export function AnchorPanel({
  id,
  title,
  trigger,
  triggerClassName,
  children,
}: {
  id: string;
  title: string;
  trigger: ReactNode;
  triggerClassName?: string;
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
        onClick={() => setOpen(true)}
      >
        {trigger}
      </button>
      <SmallPanel
        label={title}
        title={<h2 className={PANEL_TITLE}>{title}</h2>}
        isOpen={open}
        onClose={close}
      >
        <div className="mt-2 px-1.5 pb-1.5">{children}</div>
      </SmallPanel>
    </>
  );
}
