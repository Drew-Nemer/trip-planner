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
 * beside it, so two taps on one spot cannot go through. In a form the button
 * that saves makes room for the question.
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
      // Without room beside each other the delete goes above, never under the
      // thumb.
      <span
        data-asking
        className="flex flex-wrap-reverse items-center justify-between gap-2"
      >
        <button
          type="button"
          className="btn btn-quiet min-w-28"
          disabled={pending}
          onClick={() => setArmed(false)}
        >
          Keep it
        </button>
        <button
          type="button"
          className="btn btn-danger whitespace-nowrap"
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
