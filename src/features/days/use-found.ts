"use client";

import { useEffect, useMemo } from "react";
import { toastUndo } from "@/components/kit/toast-store";
import type { Fix } from "@/features/here/fix";
import { answeredOn, type FoundFacts, foundAt } from "@/features/here/found";
import { idOf } from "@/features/leaving/asking";
import type { Reach } from "@/features/leaving/taps";
import { foundWords, setAside } from "./needs";
import { keepAside, readAside, useAside } from "./use-aside";

/**
 * Says for them what being where they are tells, as if they had tapped Yes,
 * and offers Undo. Each thing only once a day: what was said and taken back,
 * on this phone or on another one, is theirs to say from then on.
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
  const today = facts?.now.slice(0, 10);
  const found = useMemo(
    () =>
      facts && foundAt(here, facts, (id) => aside[byItself(id)]?.day === today),
    [here, facts, aside, today],
  );
  useEffect(() => {
    if (!facts || !today) return;
    const before = readAside(tripId);
    const after = answeredOn(today, facts)
      .map(byItself)
      .filter((id) => before[id]?.day !== today)
      .reduce((all, id) => setAside(all, id, { today, gone: true }), before);
    if (after !== before) keepAside(tripId, after);
  }, [facts, today, tripId]);
  useEffect(() => {
    if (!found) return;
    const { step, plan, day } = found;
    const say = (reached: boolean) =>
      onSay({ day, planId: plan.id, step, reached });
    say(true);
    toastUndo({
      kind: idOf(found),
      words: () => foundWords(found),
      undo: () => say(false),
    });
  }, [found, onSay]);
}

const byItself = (id: string) => `by-itself-${id}`;
