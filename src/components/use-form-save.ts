"use client";

import { unstable_rethrow } from "next/navigation";
import { type FormEvent, useState, useTransition } from "react";
import type { ActionResult } from "@/lib/forms";
import { announceSaved, SAVE_FAILED_MESSAGE } from "./save-failed";

/**
 * What every form here does with a save: it is `pending` while it runs, and
 * `error` says why when it did not work. What was typed stays, also when the
 * save never reached the server, such as on a dropped signal.
 */
export function useFormSave(
  action: (formData: FormData) => Promise<ActionResult>,
  onSaved?: (form: HTMLFormElement) => void,
) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    // Which of its buttons was pressed, where a form has more than one.
    const button = (event.nativeEvent as SubmitEvent).submitter;
    if (button instanceof HTMLButtonElement && button.name) {
      formData.set(button.name, button.value);
    }
    startTransition(async () => {
      let result: ActionResult;
      try {
        result = await action(formData);
      } catch (failure) {
        // Some saves finish by moving to another page; let those through.
        unstable_rethrow(failure);
        console.error(failure);
        setError(`${SAVE_FAILED_MESSAGE} What you typed is still here.`);
        return;
      }
      if (result.ok) {
        announceSaved();
        setError(null);
        onSaved?.(form);
      } else {
        setError(result.error);
      }
    });
  }

  return { pending, error, setError, onSubmit };
}
