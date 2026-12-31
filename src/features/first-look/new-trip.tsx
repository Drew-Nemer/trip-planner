"use client";

import Image from "next/image";
import {
  type CSSProperties,
  type FormEvent,
  type ReactNode,
  useDeferredValue,
  useRef,
  useState,
} from "react";
import { frost } from "@/components/kit/day/frost";
import { useCursorHere } from "@/components/use-cursor-here";
import { useFormSave } from "@/components/use-form-save";
import { useAboveKeyboard } from "@/features/add-plan/use-keyboard";
import { sceneryFor } from "@/features/pictures/scenery";
import { snowAt } from "@/features/pictures/season";
import type { Figure } from "@/features/spaces/avatar";
import type { ActionResult } from "@/lib/forms";
import { cn } from "@/lib/utils";
import { DaysButton } from "./days-button";
import type { Span } from "./month";
import styles from "./new-trip.module.css";
import { dressedFor } from "./scene-clothes";
import { Ground, SCENE_BUTTON, ScenePage, SceneTitle } from "./scene-page";
import { Stander } from "./stander";

/**
 * Starting a trip: one line for where, one button for the days. The scenery
 * follows what is typed, and so do the clothes, so the trip has begun before
 * it is saved. The form sends `place`, `start_date` and `end_date`.
 */
export function NewTrip({
  title,
  top,
  figure,
  onStart,
}: {
  title: string;
  /** The page's `SceneTop`. */
  top: ReactNode;
  /** Whoever is starting it. */
  figure: Figure;
  onStart: (formData: FormData) => Promise<ActionResult>;
}) {
  const { pending, error, setError, onSubmit } = useFormSave(onStart);
  const where = useRef<HTMLInputElement>(null);
  useCursorHere(where);
  const foot = useRef<HTMLDivElement>(null);
  useAboveKeyboard(foot, true);
  const [place, setPlace] = useState("");
  const [span, setSpan] = useState<Span>({ from: null, to: null });
  const [picking, setPicking] = useState(false);
  const places = [useDeferredValue(place)];
  const { from, to } = span;
  const [scene] = sceneryFor({
    places,
    plans: [],
    snow: from ? snowAt(places, { from, to: to ?? from }) : undefined,
  });
  const { looks, house } = dressedFor(scene);

  function start(event: FormEvent<HTMLFormElement>) {
    if (place.trim() && span.from) return onSubmit(event);
    // Asks for whichever is still missing, the place first.
    event.preventDefault();
    if (place.trim()) return setPicking(true);
    setError("Type where you’re going first.");
    where.current?.focus();
  }

  return (
    <ScenePage scene={scene}>
      {top}
      <form
        noValidate
        onSubmit={start}
        className="flex flex-1 flex-col items-center"
      >
        <fieldset disabled={pending} className="contents">
          <SceneTitle size="small">{title}</SceneTitle>
          <input
            ref={where}
            name="place"
            className={styles.place}
            aria-label="Where"
            placeholder="Stowe, skiing"
            required
            maxLength={80}
            autoComplete="off"
            autoCapitalize="words"
            enterKeyHint="next"
            style={{ "--letters": place.length || 1 } as CSSProperties}
            value={place}
            onChange={(event) => {
              setPlace(event.target.value);
              setError(null);
            }}
          />
          <DaysButton
            span={span}
            onSpan={setSpan}
            open={picking}
            onOpen={setPicking}
          />
          <Ground className="w-full">
            {house && (
              <Image
                key={house.src}
                src={house}
                alt=""
                sizes="180px"
                className={styles.house}
              />
            )}
            <Stander
              looks={looks}
              figure={figure}
              tall={336}
              className={cn(styles.traveler, house && styles.aside)}
            />
          </Ground>
          <div
            ref={foot}
            className={cn(styles.foot, "mt-8 w-full px-3.5 pb-3.5")}
          >
            {error && (
              <p
                role="alert"
                className={cn(
                  frost("words"),
                  "mb-3 rounded-xl px-3.5 py-2 text-sm font-semibold text-clay",
                )}
              >
                {error}
              </p>
            )}
            <button type="submit" className={SCENE_BUTTON}>
              {pending ? "Saving…" : "Start"}
            </button>
          </div>
        </fieldset>
      </form>
    </ScenePage>
  );
}
