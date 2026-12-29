"use client";

import Image from "next/image";
import {
  type CSSProperties,
  type FormEvent,
  type ReactNode,
  useDeferredValue,
  useState,
} from "react";
import { frost } from "@/components/kit/day/frost";
import { useFormSave } from "@/components/use-form-save";
import { sceneryFor } from "@/features/pictures/scenery";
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
  const { pending, error, onSubmit } = useFormSave(onStart);
  const [place, setPlace] = useState("");
  const [span, setSpan] = useState<Span>({ from: null, to: null });
  const [picking, setPicking] = useState(false);
  const [scene] = sceneryFor({ places: [useDeferredValue(place)], plans: [] });
  const { looks, house } = dressedFor(scene);

  function start(event: FormEvent<HTMLFormElement>) {
    if (span.from) return onSubmit(event);
    // The days are all that is missing, so it asks for them.
    event.preventDefault();
    setPicking(true);
  }

  return (
    <ScenePage scene={scene}>
      {top}
      <form onSubmit={start} className="flex flex-1 flex-col items-center">
        <fieldset disabled={pending} className="contents">
          <SceneTitle size="small">{title}</SceneTitle>
          <input
            name="place"
            className={styles.place}
            aria-label="Where"
            placeholder="Stowe, skiing"
            required
            maxLength={80}
            autoComplete="off"
            enterKeyHint="next"
            style={{ "--letters": place.length || 1 } as CSSProperties}
            value={place}
            onChange={(event) => setPlace(event.target.value)}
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
          <div className="mt-8 w-full px-3.5 pb-3.5">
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
