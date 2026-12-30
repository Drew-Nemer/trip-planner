"use client";

import { type FormEvent, type ReactNode, useState } from "react";
import { frost } from "@/components/kit/day/frost";
import { useFormSave } from "@/components/use-form-save";
import {
  CrowdRow,
  NamePlate,
  PLATE_FIELD,
  Someone,
} from "@/features/first-look/crowd-row";
import { SCENE_BUTTON, SCENE_QUIET } from "@/features/first-look/scene-page";
import { SomeoneNew } from "@/features/first-look/someone-new";
import type { ActionResult } from "@/lib/forms";
import { cn } from "@/lib/utils";
import { NEW_GUEST } from "./guest";

/**
 * "Which one is you?": a tap brings you to the front, and one button opens
 * the trip. The form sends `who`, `name` for someone new, and `how`.
 */
export function WhichOne({
  people,
  guest,
  google,
  failed,
  onJoin,
}: {
  /** Everyone there, with their figure already drawn. */
  people: { id: string; name: string; figure: ReactNode }[];
  /** Whom the invite is for, when it says so. */
  guest: string | null;
  /** Whether signing in with Google can be offered. */
  google: boolean;
  /** They tried to, and it did not finish. */
  failed: boolean;
  onJoin: (formData: FormData) => Promise<ActionResult>;
}) {
  const { pending, error, setError, onSubmit } = useFormSave(onJoin);
  const [who, setWho] = useState(guest);
  const isNew = who === NEW_GUEST;
  const choice = (id: string, label: string) => (
    <input
      type="radio"
      name="who"
      value={id}
      className="sr-only"
      aria-label={label}
      checked={who === id}
      onChange={() => {
        setWho(id);
        setError(null);
      }}
    />
  );

  function join(event: FormEvent<HTMLFormElement>) {
    const field = event.currentTarget.elements.namedItem("name");
    if (!(field instanceof HTMLInputElement) || field.value.trim()) {
      return onSubmit(event);
    }
    event.preventDefault();
    setError("Type your first name, or tap yourself above.");
    field.focus();
  }

  return (
    <form noValidate onSubmit={join} className="flex flex-1 flex-col">
      <fieldset disabled={pending} className="contents">
        <legend className="sr-only">Which one is you?</legend>
        <CrowdRow count={people.length + 1} apart={130} stepForward>
          {people.map(({ id, name, figure }) => (
            <Someone
              key={id}
              front={who === id}
              figure={figure}
              choice={choice(id, name)}
              plate={
                <NamePlate chosen={who === id}>
                  {who === id ? `I’m ${name}` : name}
                </NamePlate>
              }
            />
          ))}
          <Someone
            front={isNew}
            figure={<SomeoneNew tall={300} />}
            choice={choice(NEW_GUEST, "Someone else")}
            plate={
              isNew ? (
                <input
                  name="name"
                  className={PLATE_FIELD}
                  aria-label="Your first name"
                  placeholder="Your name"
                  required
                  maxLength={40}
                  autoComplete="given-name"
                  enterKeyHint="go"
                  // biome-ignore lint/a11y/noAutofocus: they have just asked to type it
                  autoFocus={guest !== NEW_GUEST}
                />
              ) : (
                <NamePlate>Someone else</NamePlate>
              )
            }
          />
        </CrowdRow>
        <div className="px-3.5 pb-2">
          {(error || failed) && (
            <p
              role="alert"
              className={cn(
                frost("words"),
                "mb-3 rounded-xl px-3.5 py-2 text-sm font-semibold text-clay",
              )}
            >
              {error ??
                "Signing in didn’t finish. You can try again, or just open the trip."}
            </p>
          )}
          {google ? (
            <>
              <button
                type="submit"
                name="how"
                value="google"
                className={SCENE_BUTTON}
              >
                {pending
                  ? "One moment…"
                  : failed
                    ? "Try again"
                    : "Continue with Google"}
              </button>
              <button
                type="submit"
                name="how"
                value="open"
                className={SCENE_QUIET}
              >
                Just open the trip
              </button>
            </>
          ) : (
            <button type="submit" className={SCENE_BUTTON}>
              {pending ? "One moment…" : "Open the trip"}
            </button>
          )}
        </div>
      </fieldset>
    </form>
  );
}
