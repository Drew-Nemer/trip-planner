"use client";

import { unstable_rethrow } from "next/navigation";
import { type FormEvent, type ReactNode, useState, useTransition } from "react";
import type { ActionResult } from "@/lib/forms";
import { cn } from "@/lib/utils";
import { announceSaved, whyNotSaved, withSignal } from "./save-failed";

/**
 * A form wired to a server action. While the action runs the fields lock and
 * the submit button shows it is working. On success the form clears and, if
 * it sits inside a sheet, the sheet closes, unless `onSaved` says what comes
 * next instead. On a validation failure the
 * message appears and what the person typed is kept. The same goes for a
 * save that never reached the server, such as on a dropped signal.
 */
export function ActionForm({
  action,
  submitLabel,
  className,
  children,
  footer,
  docked = false,
  onSaved,
}: {
  action: (formData: FormData) => Promise<ActionResult>;
  submitLabel: string;
  className?: string;
  children: ReactNode;
  /** Extra controls shown beside the submit button, such as Delete. */
  footer?: ReactNode;
  /**
   * For a form that is the whole page: one wide button that stays in reach
   * at the bottom of the screen, however long the form is.
   */
  docked?: boolean;
  onSaved?: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      let result: ActionResult;
      try {
        result = await withSignal(() => action(formData));
      } catch (failure) {
        // Some saves finish by moving to another page; let those through.
        unstable_rethrow(failure);
        console.error(failure);
        setError(`${whyNotSaved(failure)} What you typed is still here.`);
        return;
      }
      if (result.ok) {
        announceSaved();
        setError(null);
        form.reset();
        if (onSaved) onSaved();
        else form.closest("dialog")?.close();
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit}>
      {/* The fieldset holds the fields, so the spacing goes on it. */}
      <fieldset disabled={pending} className={cn("min-w-0", className)}>
        {children}
        {error && (
          <p role="alert" className="text-sm text-clay">
            {error}
          </p>
        )}
        <div
          className={
            docked
              ? "sticky bottom-0 z-10 bg-linear-to-t from-background from-75% to-transparent pt-6 pb-[calc(1rem+env(safe-area-inset-bottom))]"
              : "flex items-center justify-between gap-3 pt-1"
          }
        >
          {!docked && <div>{footer}</div>}
          <button
            type="submit"
            className={cn("btn btn-primary", docked && "w-full")}
          >
            {pending ? "Saving…" : submitLabel}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
