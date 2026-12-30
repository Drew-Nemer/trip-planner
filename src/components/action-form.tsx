"use client";

import type { ReactNode } from "react";
import type { ActionResult } from "@/lib/forms";
import { cn } from "@/lib/utils";
import { useFormSave } from "./use-form-save";

/**
 * A form wired to a server action. While the action runs the fields lock and
 * the submit button shows it is working. On success the form clears and, if
 * it sits inside a sheet, the sheet closes, unless `onSaved` says what comes
 * next instead. On a validation failure the
 * message appears and what the person typed is kept. The same goes for a
 * save that never reached the server, such as on a dropped signal.
 *
 * It names the fields that were changed since the form opened, so an edit
 * leaves alone what someone else changed in the meantime.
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
  const { pending, error, form } = useFormSave(action, (sent) => {
    sent.reset();
    if (onSaved) onSaved();
    else sent.closest("dialog")?.close();
  });

  return (
    <form {...form}>
      {/* The fieldset holds the fields, so the spacing goes on it. */}
      <fieldset disabled={pending} className={cn("min-w-0", className)}>
        {children}
        {error && (
          <p role="alert" className="text-sm text-clay">
            {error}
          </p>
        )}
        <div
          data-foot
          className={
            docked
              ? "sticky bottom-0 z-10 bg-linear-to-t from-background from-75% to-transparent pt-6 pb-[calc(1rem+env(safe-area-inset-bottom))]"
              : "flex items-center justify-between gap-3 pt-1 has-data-asking:[&>button]:hidden"
          }
        >
          {!docked && <div className="has-data-asking:flex-1">{footer}</div>}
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
