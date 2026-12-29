"use client";

import { useEffect, useMemo } from "react";
import { toastUndo } from "@/components/kit/toast-store";
import type { Fix } from "@/features/here/fix";
import { type FoundFacts, foundAt } from "@/features/here/found";
import { idOf } from "@/features/leaving/asking";
import type { Reach } from "@/features/leaving/taps";
import { foundWords, setAside } from "./needs";
import { keepAside, readAside, useAside } from "./use-aside";

/**
 * Says for them what being where they are tells, as if they had tapped Yes,
 * and offers Undo. What they took back is theirs to say for the rest of the
 * day, and so is what they answered with "Not yet".
 */
export function useFound({
  tripId,
  here,
  facts,
  onSay,
}: {
  tripId: string;
  here: Fix | null;
  facts: FoundFacts | null;
  onSay: (reach: Reach) => void;
}) {
  const aside = useAside(tripId);
  const found = useMemo(
    () =>
      facts &&
      foundAt(here, facts, (id) =>
        [id, byItself(id)].some(
          (one) =>
            aside[one]?.gone && aside[one].day === facts.now.slice(0, 10),
        ),
      ),
    [here, facts, aside],
  );
  useEffect(() => {
    if (!found) return;
    const { step, plan, day } = found;
    const id = idOf(found);
    const say = (reached: boolean) =>
      onSay({ day, planId: plan.id, step, reached });
    say(true);
    toastUndo({
      kind: id,
      words: () => foundWords(found),
      undo: () => {
        // First, or it would be found again at once.
        keepAside(
          tripId,
          setAside(readAside(tripId), byItself(id), { today: day, gone: true }),
        );
        say(false);
      },
    });
  }, [found, onSay, tripId]);
}

const byItself = (id: string) => `by-itself-${id}`;
