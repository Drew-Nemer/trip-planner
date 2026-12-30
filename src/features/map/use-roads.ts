"use client";

import { useEffect, useMemo, useState } from "react";
import { routes } from "@/lib/routes";
import { type RoadsAnswer, withAnswer } from "./roads-answer";
import { roadKeys, roadsMissing, type Track } from "./track";

const NONE: RoadsAnswer = { found: {}, failed: [] };

/**
 * The shapes of the roads. The page brings the ones that are known. The
 * others are looked up while the map is already there, a few at a time, and
 * until then a way is drawn as a curve. Without signal it stays one.
 */
export function useRoads(
  spaceKey: string,
  tripId: string,
  known: Record<string, string>,
  days: Track[],
): Record<string, string> {
  const [answers, setAnswers] = useState(NONE);
  const shapes = useMemo(
    () => ({ ...known, ...answers.found }),
    [known, answers.found],
  );
  const { failed } = answers;
  const wanted = useMemo(
    () =>
      roadsMissing(days, (key) => key in shapes || failed.includes(key))
        .map((way) => roadKeys(way)[0])
        .join(" "),
    [days, shapes, failed],
  );

  // Each answer leaves fewer to ask for, and with that asks for the next few.
  // After one that brings nothing new, or none at all, it lets it be.
  useEffect(() => {
    if (!wanted) return;
    const asking = new AbortController();
    fetch(routes.roads(spaceKey, tripId), {
      method: "POST",
      body: JSON.stringify({ without: failed, wanted: wanted.split(" ") }),
      signal: asking.signal,
    })
      .then((answer) => (answer.ok ? answer.json() : NONE))
      .then((next: RoadsAnswer) => {
        if (asking.signal.aborted) return;
        setAnswers((before) => withAnswer(before, next));
      })
      .catch(() => {});
    return () => asking.abort();
  }, [wanted, failed, spaceKey, tripId]);

  return shapes;
}
