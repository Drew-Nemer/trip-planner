"use client";

import { type ReactNode, useRef, useState, useTransition } from "react";
import { saved } from "./save-failed";

const DOUBLE_TAP_MS = 500;

/**
 * A button for actions that cannot be undone. The first tap asks, the second
 * tap does it, so nothing is deleted by a stray thumb. A second tap that
 * lands within half a second is a double tap, not an answer, and is ignored.
 *
 * With `careful`, for something big like a whole trip, the first tap swaps
 * the button for "Keep it" where the thumb already is, with the delete
 * above it, so two taps on one spot cannot go through.
 */
export function ConfirmButton({
  action,
  children,
  confirmLabel,
  pendingLabel = "Working…",
  careful = false,
  className = "btn btn-danger",
}: {
  action: () => Promise<unknown>;
  children: ReactNode;
  confirmLabel: string;
  /** Shown while the action runs. */
  pendingLabel?: string;
  careful?: boolean;
  className?: string;
}) {
  const [armed, setArmed] = useState(false);
  const armedAt = useRef(0);
  const [pending, startTransition] = useTransition();
  const arm = () => {
    armedAt.current = Date.now();
    setArmed(true);
  };
  const run = () => {
    if (Date.now() - armedAt.current < DOUBLE_TAP_MS) return;
    startTransition(async () => {
      await saved(action);
      setArmed(false);
    });
  };

  if (careful && armed) {
    return (
      <span className="relative inline-block">
        {/* In the flow, so it lands on the spot the first tap hit. */}
        <button
          type="button"
          className="btn btn-quiet min-w-28"
          disabled={pending}
          onClick={() => setArmed(false)}
        >
          Keep it
        </button>
        {/* Out of the flow, above, so it can never slide under the thumb. */}
        <button
          type="button"
          className="btn btn-danger absolute bottom-full left-0 mb-2 whitespace-nowrap"
          disabled={pending}
          onClick={run}
        >
          {pending ? pendingLabel : confirmLabel}
        </button>
      </span>
    );
  }

  return (
    <button
      type="button"
      className={className}
      disabled={pending}
      onBlur={() => setArmed(false)}
      onClick={armed ? run : arm}
    >
      {pending ? pendingLabel : armed ? confirmLabel : children}
    </button>
  );
}
