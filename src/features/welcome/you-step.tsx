"use client";

import { type FormEvent, useRef } from "react";
import { useCursorHere } from "@/components/use-cursor-here";
import { useFormSave } from "@/components/use-form-save";
import { SCENE_BUTTON } from "@/features/first-look/scene-page";
import type { Figure } from "@/features/spaces/avatar";
import { FigurePicker } from "@/features/spaces/figure-picker";
import { NameOnPlate } from "@/features/spaces/name-on-plate";
import { useSettled } from "@/features/spaces/use-settled";
import type { Person } from "@/lib/database.types";
import type { ActionResult } from "@/lib/forms";
import styles from "./you.module.css";

/**
 * "This is you". The figure and the name save themselves, and Next goes on.
 * A name Google already gave stands on the plate; it is typed over right
 * there.
 */
export function YouStep({
  name,
  avatar,
  onName,
  onTyped,
  onFigure,
}: {
  /** Null when nobody has said it yet. */
  name: string | null;
  avatar: Person["avatar"];
  onName: (formData: FormData) => Promise<ActionResult>;
  /** Keeps the name as it is typed, in case they stop halfway. */
  onTyped: (name: string) => Promise<unknown>;
  onFigure: (figure: Figure) => Promise<unknown>;
}) {
  const { pending, error, setError, onSubmit } = useFormSave(onName);
  const plate = useRef<HTMLInputElement>(null);
  useCursorHere(plate);
  const typed = useSettled(() => {
    const name = plate.current?.value.trim();
    // Next says it when this doesn't work.
    if (name) onTyped(name).catch(() => {});
  });

  function next(event: FormEvent<HTMLFormElement>) {
    typed.cancel();
    if (plate.current?.value.trim()) return onSubmit(event);
    event.preventDefault();
    setError("Type your first name, then Next.");
    plate.current?.focus();
  }

  return (
    <form noValidate onSubmit={next} className="flex flex-1 flex-col">
      <fieldset disabled={pending} className="contents">
        <div className={styles.across}>
          <FigurePicker
            className={styles.picker}
            name={name ?? "You"}
            avatar={avatar}
            onChange={onFigure}
            plate={
              <NameOnPlate
                ref={plate}
                className={styles.plate}
                value={name}
                required
                autoComplete="given-name"
                enterKeyHint="next"
                onInput={() => {
                  setError(null);
                  typed.soon();
                }}
              />
            }
            foot={
              <div className="mt-3">
                {error && (
                  <p
                    role="alert"
                    className="mb-2 text-center text-sm font-semibold text-clay"
                  >
                    {error}
                  </p>
                )}
                <button type="submit" className={SCENE_BUTTON}>
                  {pending ? "Saving…" : "Next"}
                </button>
              </div>
            }
          />
        </div>
      </fieldset>
    </form>
  );
}
