"use client";

import { usePathname } from "next/navigation";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { shownPart } from "@/features/navigation/shown-part";
import { keptIn } from "@/features/navigation/trip-place";
import {
  type Asked,
  DraftContext,
  HostContext,
  OpenerContext,
  type ShownDraft,
  type Start,
  StartContext,
} from "./adding";

/**
 * Around all the pages of a trip: one add panel for every plus on them. It
 * stays while the pages change, so a line that was half typed is still there
 * on the next one.
 */
export function AddHost({
  tripId,
  panel,
  children,
}: {
  tripId: string;
  /** The `AddPanel`, which may arrive after the page. */
  panel: ReactNode;
  children: ReactNode;
}) {
  const [asked, setAsked] = useState<Asked | null>(null);
  const [draft, show] = useState<ShownDraft | null>(null);
  const start = useCallback(
    (to: Start = {}) => {
      const kept = keptIn(tripId);
      setAsked({
        adds: "plan",
        near: to.gap?.day ?? to.day ?? kept.day,
        who: kept.who,
        ...to,
      });
    },
    [tripId],
  );
  const close = useCallback(() => setAsked(null), []);

  // The page knows how to open a plan, and the panel stands beside the page.
  const opener = useRef<(planId: string) => void>(null);
  const opensWith = useCallback((open: (planId: string) => void) => {
    opener.current = open;
    return () => {
      if (opener.current === open) opener.current = null;
    };
  }, []);
  const openPlan = useCallback((planId: string) => {
    opener.current?.(planId);
    return opener.current !== null;
  }, []);
  const hosting = useMemo(
    () => ({ asked, close, show, openPlan }),
    [asked, close, openPlan],
  );

  // Another page, by the back button or by opening a look.
  const pathname = usePathname();
  // biome-ignore lint/correctness/useExhaustiveDependencies: the path says when
  useEffect(() => close, [pathname, close]);

  // The panel covers a good part of the page, so the plan being typed is
  // brought up to where it can be seen.
  const at = draft && `${draft.day} ${draft.at}`;
  useEffect(() => {
    if (!at) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    shownPart("draft")?.scrollIntoView({
      block: "start",
      behavior: calm ? "auto" : "smooth",
    });
  }, [at]);

  return (
    <StartContext value={start}>
      <DraftContext value={draft}>
        <OpenerContext value={opensWith}>{children}</OpenerContext>
      </DraftContext>
      <HostContext value={hosting}>{panel}</HostContext>
    </StartContext>
  );
}
