"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { type ComponentProps, useEffect, useSyncExternalStore } from "react";
import { useToday } from "@/components/use-today";
import {
  type Days,
  homePlace,
  LOOKS,
  type Look,
  readDay,
  readDays,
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
/** The look used last, for every trip, kept on this device. */
const LOOK_KEY = "trip-look";

const listeners = new Set<() => void>();

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

/** Reads and writes that shrug when a browser allows no storage. */
function read(area: "localStorage" | "sessionStorage", key: string) {
  try {
    return window[area].getItem(key);
  } catch {
    return null;
  }
}

function write(
  area: "localStorage" | "sessionStorage",
  key: string,
  value: string,
) {
  try {
    window[area].setItem(key, value);
  } catch {
    // Trips then open on what fits the moment every time.
  }
}

const isLook = (value: unknown): value is Look =>
  typeof value === "string" && Object.hasOwn(LOOKS, value);

function parsePlace(text: string | null): TripPlace | null {
  if (!text) return null;
  try {
    const place = JSON.parse(text);
    return isLook(place?.look) && readDays(String(place.days)) ? place : null;
  } catch {
    return null;
  }
}

/**
 * Tells the frame what is on screen now, such as the day that was slid to:
 * once per day passed, not while it moves. The other look then opens there.
 */
export function keepPlace(tripId: string, change: Partial<TripPlace>) {
  const key = placeKey(tripId);
  const before = parsePlace(read("sessionStorage", key));
  const place = { look: "path", days: "all", ...before, ...change };
  const text = JSON.stringify(place);
  if (text === read("sessionStorage", key)) return;
  write("sessionStorage", key, text);
  if (change.look) write("localStorage", LOOK_KEY, change.look);
  for (const listener of listeners) listener();
}

/** What was on screen last in this trip, or null when it was not open yet. */
export function useTripPlace(tripId: string): TripPlace | null {
  return parsePlace(
    useSyncExternalStore(
      subscribe,
      () => read("sessionStorage", placeKey(tripId)),
      () => null,
    ),
  );
}

/** The address of what a trip opens on. */
export function useTripHome(spaceKey: string, trip: TripSpan): string {
  const today = useToday();
  const last = useSyncExternalStore(
    subscribe,
    () => read("localStorage", LOOK_KEY),
    () => null,
  );
  const look = isLook(last) ? last : "path";
  return tripHref(spaceKey, trip.id, homePlace(trip, today, look));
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
      ...(day && { day }),
    });
  }, [tripId, look, shown, day, show, outfits]);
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
  const home = useTripHome(spaceKey, trip);
  const place = useTripPlace(trip.id);
  return (
    <Link {...link} href={place ? tripHref(spaceKey, trip.id, place) : home} />
  );
}
