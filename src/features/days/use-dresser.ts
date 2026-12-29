"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Look } from "@/features/board/stops";
import type { dressingFor } from "@/features/outfits/room/dressing-for";
import type { BagOnTrip } from "@/features/packing/bags";
import type { Outfit } from "@/lib/database.types";
import type { DressInPlace, Worn } from "./dress-in-place";

/** What there is to dress her with, read once for all her looks. */
export type Wardrobe = { outfits: Outfit[] } & Pick<
  Parameters<typeof dressingFor>[0],
  "links" | "packingItems" | "people"
> & { bags: BagOnTrip[] };

/** A look she was just dressed in is shown from here until the page knows. */
const PAGE_KNOWS_BY = 5000;

const load = () => import("./dress-in-place");

/**
 * Dressing her on the day page. Its code comes once the page has settled, so
 * the page is there sooner and the tap on her still answers at once, also
 * without a connection.
 */
export function useDresser(
  { outfits, packingItems }: Wardrobe,
  looksOnPage: Record<string, Look>,
) {
  const [Overlay, setOverlay] = useState<typeof DressInPlace | null>(null);
  const [at, setAt] = useState<{
    outfit: string;
    day: number;
    leaving: boolean;
  } | null>(null);
  const [just, setJust] = useState<{ outfit: string; worn: Worn } | null>(null);
  const back = useRef(false);

  useEffect(() => {
    const timer = setTimeout(
      () =>
        load().then(
          (code) => setOverlay(() => code.DressInPlace),
          () => {},
        ),
      1200,
    );
    return () => clearTimeout(timer);
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the page has heard of it when its looks are new
  useEffect(() => setJust(null), [looksOnPage]);
  useEffect(() => {
    if (!just) return;
    const timer = setTimeout(() => setJust(null), PAGE_KNOWS_BY);
    return () => clearTimeout(timer);
  }, [just]);

  // Once she stands on the path again, the keyboard is on her as before.
  useEffect(() => {
    if (at || !back.current) return;
    back.current = false;
    if (document.activeElement !== document.body) return;
    document
      .querySelector<HTMLElement>("[data-touch-her=here]")
      ?.focus({ preventScroll: true });
  }, [at]);

  const withJust = useCallback(
    (looks: Record<string, Look>) =>
      just && looks[just.outfit]
        ? { ...looks, [just.outfit]: { ...looks[just.outfit], ...just.worn } }
        : looks,
    [just],
  );

  const outfit = at && outfits.find(({ id }) => id === at.outfit);
  return {
    dressed:
      Overlay && at && outfit
        ? { Overlay, outfit, day: at.day, leaving: at.leaving }
        : null,
    /** Her looks, with the one she was just dressed in as it is now. */
    withJust,
    /** Whether she can be dressed here. If not, her link leads to Outfits. */
    dress: (id: string, day: number) => {
      if (packingItems.length === 0) return false;
      if (!Overlay || !outfits.some((each) => each.id === id)) return false;
      setAt({ outfit: id, day, leaving: false });
      return true;
    },
    onLeave: () => setAt((now) => now && { ...now, leaving: true }),
    onLeft: (worn: Worn) => {
      back.current = true;
      if (at) setJust({ outfit: at.outfit, worn });
      setAt(null);
    },
  };
}
