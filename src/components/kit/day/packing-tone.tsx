"use client";

import { type ReactNode, useEffect } from "react";
import { useToday } from "@/components/use-today";
import type { Trip } from "@/lib/database.types";
import { packingIsUrgent } from "@/lib/packing-urgent";
import { cn } from "@/lib/utils";
import styles from "./day.module.css";

/**
 * How loud "to pack" is on the pages inside it: gray while the trip is far
 * off, red from a week before. One of these around a trip is enough. The
 * marks, tiles, cards and shelves of the kit follow by themselves, and a
 * screen's own marks do when they take their color from `--to-pack`.
 *
 * Until the device has said what day it is, it is gray: a page may turn red
 * when it wakes up, but it never raises an alarm and takes it back.
 */
export function PackingTone({
  trip,
  children,
}: {
  trip: Pick<Trip, "start_date" | "end_date">;
  children: ReactNode;
}) {
  const today = useToday();
  const calm = today === null || !packingIsUrgent(trip, today);

  // What opens over a page, or is carried in the hand, hangs on the body and
  // so outside this element. It has to follow the same tone.
  useEffect(() => {
    if (!calm) return;
    const { classList } = document.body;
    classList.add(styles.calm);
    return () => classList.remove(styles.calm);
  }, [calm]);

  return <Tone calm={calm}>{children}</Tone>;
}

/** The two tones by hand, for the gallery. A page uses `PackingTone`. */
export function Tone({
  calm,
  children,
}: {
  calm: boolean;
  children: ReactNode;
}) {
  return <div className={cn(styles.tone, calm && styles.calm)}>{children}</div>;
}
