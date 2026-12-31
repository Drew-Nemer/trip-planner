"use client";

import { unstable_rethrow } from "next/navigation";
import {
  type FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { CHANGED_FIELDS, differing } from "@/lib/changed-fields";
import type { ActionResult } from "@/lib/forms";
import { dropForm, keepForm, refillForm } from "./kept-form";
import { announceSaved, whyNotSaved, withSignal } from "./save-failed";
import { sendForm } from "./send-form";

/**
 * What every form here does with a save: it is `pending` while it runs, and
 * `error` says why when it did not work. What was typed stays, also when the
 * save never reached the server, such as on a dropped signal, and when the
 * page was loaded afresh before it was saved. It says which fields were
 * changed, so that two people editing one thing keep both. Spread `form` on
 * the form for these; `onSubmit` alone only saves.
 */
export function useFormSave(
  action: (formData: FormData) => Promise<ActionResult>,
  onSaved?: (form: HTMLFormElement) => void,
) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLFormElement>(null);
  /** What the form said when it opened, or after its last save. */
  const opened = useRef<FormData | null>(null);
  /** Changed once is changed: setting it back to how it was counts too. */
  const changed = useRef(new Set<string>());

  const remember = useCallback(() => {
    if (!opened.current && ref.current) {
      opened.current = new FormData(ref.current);
    }
  }, []);
  useEffect(() => {
    remember();
    if (ref.current && opened.current) {
      refillForm(ref.current, opened.current);
    }
  }, [remember]);
  /** Does something with what is kept of the form on this phone. */
  const kept = (what: typeof keepForm) => {
    if (ref.current && opened.current) what(ref.current, opened.current);
  };

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const sent = event.currentTarget;
    const formData = new FormData(sent);
    if (opened.current) {
      for (const name of differing(opened.current, formData)) {
        changed.current.add(name);
      }
      formData.set(CHANGED_FIELDS, [...changed.current].join(" "));
    }
    // Which of its buttons was pressed, where a form has more than one.
    const button = (event.nativeEvent as SubmitEvent).submitter;
    if (button instanceof HTMLButtonElement && button.name) {
      formData.set(button.name, button.value);
    }
    startTransition(async () => {
      let result: ActionResult;
      try {
        result = await withSignal(() => sendForm(action, formData));
      } catch (failure) {
        // Some saves finish by moving to another page; let those through.
        try {
          unstable_rethrow(failure);
        } catch (move) {
          kept(dropForm);
          throw move;
        }
        console.error(failure);
        setError(`${whyNotSaved(failure)} What you typed is still here.`);
        return;
      }
      if (result.ok) {
        announceSaved();
        setError(null);
        kept(dropForm);
        // The next edit starts from what is there when it is touched.
        opened.current = null;
        changed.current.clear();
        onSaved?.(sent);
      } else {
        setError(result.error);
      }
    });
  }

  return {
    pending,
    error,
    setError,
    onSubmit,
    form: {
      ref,
      onSubmit,
      onInput: () => kept(keepForm),
      // Closed without saving, and sure of it.
      onReset: () => kept(dropForm),
      onFocusCapture: remember,
      onPointerDownCapture: remember,
      onKeyDownCapture: remember,
    },
  };
}
