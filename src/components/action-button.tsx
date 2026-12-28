"use client";

import { type ReactNode, useTransition } from "react";
import { saved } from "./save-failed";

/** A button that runs a server action and shows it is working meanwhile. */
export function ActionButton({
  action,
  children,
  className = "btn btn-quiet",
}: {
  action: () => Promise<unknown>;
  children: ReactNode;
  className?: string;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      className={className}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await saved(action);
        })
      }
    >
      {children}
    </button>
  );
}
