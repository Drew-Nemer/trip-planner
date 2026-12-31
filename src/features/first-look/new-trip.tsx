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
import { sendOnce } from "@/components/send-once";
import { useCursorHere } from "@/components/use-cursor-here";
import { useFormSave } from "@/components/use-form-save";
import { useAboveKeyboard } from "@/features/add-plan/use-keyboard";
import { sceneryFor } from "@/features/pictures/scenery";
import { snowAt } from "@/features/pictures/season";
import type { Figure } from "@/features/spaces/avatar";
import { type Bringing, FromOld } from "@/features/trips/from-old/from-old";
import type { OldTrip, WhatCame } from "@/features/trips/from-old/what-came";
import type { ActionResult } from "@/lib/forms";
import { cn } from "@/lib/utils";
import { DaysButton } from "./days-button";
import type { Span } from "./month";
import styles from "./new-trip.module.css";
import { dressedFor } from "./scene-clothes";
import { Ground, SCENE_BUTTON, ScenePage, SceneTitle } from "./scene-page";
import { Stander } from "./stander";

/** The longest name a trip can have. */
const LONGEST = 80;

/** Trips that are over, to start a new one from. */
type Old = {
  trips: OldTrip[];
  /** What was on one of them. */
  lookInto: (tripId: string) => Promise<WhatCame>;
  onStart: (
    bringing: { trip: string; picked: string[]; as: string },
    formData: FormData,
  ) => Promise<ActionResult>;
};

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
  old,
}: {
  title: string;
  /** The page's `SceneTop`. */
  top: ReactNode;
  /** Whoever is starting it. */
  figure: Figure;
  onStart: (formData: FormData) => Promise<ActionResult>;
  /** Not given for a household's very first trip. */
  old?: Old;
}) {
  const [bringing, setBringing] = useState<Bringing | null>(null);
  const { pending, error, setError, onSubmit } = useFormSave((formData) => {
    if (!old || !bringing) return onStart(formData);
    const brings = { trip: bringing.trip.id, picked: bringing.picked };
    const said = { ...brings, ...Object.fromEntries(formData) };
    return sendOnce("new-trip", [said], ([as]) =>
      old.onStart({ ...brings, as }, formData),
    );
  });
  const where = useRef<HTMLInputElement>(null);
  useCursorHere(where);
  const foot = useRef<HTMLDivElement>(null);
  useAboveKeyboard(foot, true);
  const [place, setPlace] = useState("");
  /** What an old trip filled in there. */
  const [filledIn, setFilledIn] = useState("");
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

  function bring(next: Bringing | null) {
    setBringing(next);
    // What was typed stays. What an old trip filled in goes along with it.
    if (place.trim() && place !== filledIn) return;
    const filled = next?.trip.place.slice(0, LONGEST) ?? "";
    setPlace(filled);
    setFilledIn(filled);
    setError(null);
  }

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
            maxLength={LONGEST}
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
          {old && (
            <FromOld
              trips={old.trips}
              lookInto={old.lookInto}
              bringing={bringing}
              onBringing={bring}
            />
          )}
          <div
            ref={foot}
            className={cn(
              styles.foot,
              "w-full px-3.5 pb-3.5",
              old?.trips.length ? "mt-3" : "mt-8",
            )}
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
