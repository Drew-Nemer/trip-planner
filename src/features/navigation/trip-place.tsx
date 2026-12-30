"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { type ComponentProps, useEffect, useSyncExternalStore } from "react";
import { localToday, useToday } from "@/components/use-today";
import { readStored, store } from "./storage";
import {
  type Days,
  homePlace,
  type Kept,
  keeping,
  LOOKS,
  type Look,
  PAGE_VIEWS,
  type PageView,
  readDay,
  readDays,
  stillKept,
  type TripPlace,
  type TripSpan,
  tripHref,
} from "./trip-views";

/**
 * What someone is looking at in each trip, so that coming back from Outfits
 * or Packing finds it as it was. It lasts as long as the app stays open:
 * opened afresh, a trip shows what fits the moment.
 */
const placeKey = (tripId: string) => `trip-place:${tripId}`;
/** The look picked last, for every trip, kept on this device. */
const LOOK_KEY = "trip-look-picked";

const listeners = new Set<() => void>();

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  // By the time the phone is taken up again, "today" can be another day.
  document.addEventListener("visibilitychange", onChange);
  return () => {
    listeners.delete(onChange);
    document.removeEventListener("visibilitychange", onChange);
  };
}

const isLook = (value: unknown): value is Look =>
  typeof value === "string" && Object.hasOwn(LOOKS, value);

function parseKept(text: string | null): Kept {
  if (!text) return {};
  try {
    const kept = JSON.parse(text);
    return kept && typeof kept === "object" ? kept : {};
  } catch {
    return {};
  }
}

/** What is kept and still true, as text, so that it can be compared. */
function keptText(tripId: string): string {
  const kept = parseKept(readStored("sessionStorage", placeKey(tripId)));
  return JSON.stringify(stillKept(kept, localToday()));
}

/**
 * Tells the frame what is on screen now, such as the day that was slid to:
 * once per day passed, not while it moves. The other pages then open there.
 */
export function keepPlace(tripId: string, change: Kept) {
  const before = keptText(tripId);
  const text = JSON.stringify(keeping(parseKept(before), change, localToday()));
  if (text === before) return;
  store("sessionStorage", placeKey(tripId), text);
  for (const listener of listeners) listener();
}

/**
 * Remembers a look someone picked, so that trips open on it from then on.
 * Ending up on one by a link to a day, say, is not picking it.
 */
export function pickLook(look: Look) {
  store("localStorage", LOOK_KEY, look);
  for (const listener of listeners) listener();
}

/** What is kept right now, for code that runs outside of drawing. */
export function keptIn(tripId: string): Kept {
  return parseKept(keptText(tripId));
}

/** What someone was last looking at in this trip, on any of its pages. */
export function useKept(tripId: string): Kept {
  return parseKept(
    useSyncExternalStore(
      subscribe,
      () => keptText(tripId),
      () => null,
    ),
  );
}

/** How Trip itself was left, or null when it was not open yet. */
export function placeIn({ look, days, ...kept }: Kept): TripPlace | null {
  return isLook(look) && days && readDays(String(days))
    ? { ...kept, look, days }
    : null;
}

export function useTripPlace(tripId: string): TripPlace | null {
  return placeIn(useKept(tripId));
}

const pickedLook = (): Look => {
  const last = readStored("localStorage", LOOK_KEY);
  return isLook(last) ? last : "path";
};

/** The address of what a trip opens on, for code that runs outside of drawing. */
export function homeHref(
  spaceKey: string,
  trip: TripSpan,
  today: string | null,
  look: Look = pickedLook(),
): string {
  return tripHref(spaceKey, trip.id, homePlace(trip, today, look));
}

/** The address of what a trip opens on. */
export function useTripHome(spaceKey: string, trip: TripSpan): string {
  const today = useToday();
  const look = useSyncExternalStore(
    subscribe,
    pickedLook,
    () => "path" as const,
  );
  return homeHref(spaceKey, trip, today, look);
}

/** The address of what was on screen when Trip was left, or what it opens on. */
export function useTripBack(spaceKey: string, trip: TripSpan): string {
  const home = useTripHome(spaceKey, trip);
  const today = useToday();
  const place = useTripPlace(trip.id);
  const { page } = useKept(trip.id);
  // Kept by an older version of the app, it may be a page that is gone.
  if (page && Object.hasOwn(PAGE_VIEWS, page)) {
    return PAGE_VIEWS[page](spaceKey, trip.id);
  }
  if (!place) return home;
  // After a night "today" is let go of, and another day fits the moment.
  const day = place.day ?? homePlace(trip, today, place.look).day;
  return tripHref(spaceKey, trip.id, { ...place, day });
}

/**
 * Put on each page that looks at the trip. The address knows the day and the
 * filters; `days` is how many this page shows when the address leaves it out.
 */
export function KeepPlace({
  tripId,
  look,
  days,
}: {
  tripId: string;
  look: Look;
  days: Days;
}) {
  const search = useSearchParams();
  const shown = readDays(search.get("days"), search.get("view")) ?? days;
  const day = readDay(search.get("day") ?? search.get("from"));
  const show = search.get("show") ?? undefined;
  const outfits = search.get("outfits") === "off" ? "off" : undefined;
  useEffect(() => {
    keepPlace(tripId, {
      look,
      days: shown,
      show,
      outfits,
      page: undefined,
      ...(day && { day }),
    });
  }, [tripId, look, shown, day, show, outfits]);
  return null;
}

/**
 * Put on a page that shows one person's things, one bag or one day, so that
 * the other areas open on the same. What the page leaves out stays as it was.
 */
export function Keep({
  tripId,
  who,
  bag,
  days = "",
}: {
  tripId: string;
  who?: string | null;
  bag?: string;
  /**
   * The day it is about, or several with a space between them, such as those
   * a look is worn on. The one being looked at stays if it is among them.
   */
  days?: string;
}) {
  useEffect(() => {
    const [first, ...more] = days.split(" ");
    const isAmong = more.includes(keptIn(tripId).day ?? "");
    keepPlace(tripId, {
      ...(who && { who }),
      ...(bag && { bag }),
      ...(first && !isAmong && { day: first }),
    });
  }, [tripId, who, bag, days]);
  return null;
}

/** Starts with one person's things, until someone else is picked. */
export function StartWith({ tripId, who }: { tripId: string; who: string }) {
  useEffect(() => {
    if (!keptIn(tripId).who) keepPlace(tripId, { who });
  }, [tripId, who]);
  return null;
}

/** Put on the pages of Trip that leave the day and the look as they were. */
export function KeepPage({ tripId, page }: { tripId: string; page: PageView }) {
  useEffect(() => keepPlace(tripId, { page }), [tripId, page]);
  return null;
}

/** A link that opens a trip on what fits the moment. */
export function OpenTrip({
  spaceKey,
  trip,
  ...link
}: Omit<ComponentProps<typeof Link>, "href"> & {
  spaceKey: string;
  trip: TripSpan;
}) {
  return <Link {...link} href={useTripHome(spaceKey, trip)} />;
}

/** A link back into a trip, to what was on screen when it was left. */
export function BackToTrip({
  spaceKey,
  trip,
  ...link
}: Omit<ComponentProps<typeof Link>, "href"> & {
  spaceKey: string;
  trip: TripSpan;
}) {
  return <Link {...link} href={useTripBack(spaceKey, trip)} />;
}
