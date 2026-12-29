"use client";

import { useEffect, useMemo, useState } from "react";
import { routes } from "@/lib/routes";
import type { RoadsAnswer } from "./roads-answer";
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
  useEffect(() => {
    if (!wanted) return;
    const asking = new AbortController();
    fetch(routes.roads(spaceKey, tripId), {
      method: "POST",
      body: JSON.stringify({ without: failed }),
      signal: asking.signal,
    })
      .then((answer) => (answer.ok ? answer.json() : NONE))
      .then((next: RoadsAnswer) => {
        if (asking.signal.aborted) return;
        setAnswers((before) => ({
          found: { ...before.found, ...next.found },
          failed: [...new Set([...before.failed, ...next.failed])],
        }));
      })
      .catch(() => {});
    return () => asking.abort();
  }, [wanted, failed, spaceKey, tripId]);

  return shapes;
}
