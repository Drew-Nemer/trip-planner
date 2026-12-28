"use client";

import { type ReactNode, useState, useTransition } from "react";

/**
 * A button for actions that cannot be undone. The first tap asks, the second
 * tap does it, so nothing is deleted by a stray thumb.
 */
export function ConfirmButton({
  action,
  children,
  confirmLabel,
  className = "btn btn-danger",
}: {
  action: () => Promise<unknown>;
  children: ReactNode;
  confirmLabel: string;
  className?: string;
}) {
  const [armed, setArmed] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      className={className}
      disabled={pending}
      onBlur={() => setArmed(false)}
      onClick={() => {
        if (!armed) return setArmed(true);
        startTransition(async () => {
          await action();
        });
      }}
    >
      {pending ? "Deleting…" : armed ? confirmLabel : children}
    </button>
  );
}
