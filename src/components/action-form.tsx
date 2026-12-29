"use client";

import { unstable_rethrow } from "next/navigation";
import {
  type FormEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { CHANGED_FIELDS, differing } from "@/lib/changed-fields";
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
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
  /** What the form said when it opened, or after its last save. */
  const opened = useRef<FormData | null>(null);
  /** Changed once is changed: setting it back to how it was counts too. */
  const changed = useRef(new Set<string>());

  const remember = () => {
    if (!opened.current && form.current) {
      opened.current = new FormData(form.current);
    }
  };
  useEffect(remember, []);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const sent = event.currentTarget;
    const formData = new FormData(sent);
    if (opened.current) {
      for (const name of differing(opened.current, formData)) {
        changed.current.add(name);
      }
      formData.set(CHANGED_FIELDS, [...changed.current].join(" "));
    }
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
        sent.reset();
        // The next edit starts from what is there when it is touched.
        opened.current = null;
        changed.current.clear();
        if (onSaved) onSaved();
        else sent.closest("dialog")?.close();
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <form
      ref={form}
      onSubmit={handleSubmit}
      onFocusCapture={remember}
      onPointerDownCapture={remember}
      onKeyDownCapture={remember}
    >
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
