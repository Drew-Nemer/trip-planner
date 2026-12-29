"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { useToday } from "@/components/use-today";
import { routes } from "@/lib/routes";
import { readLeft, tripToOpen, whereToReopen } from "./reopen";
import { readStored, store } from "./storage";
import { homeHref, keptIn, placeIn } from "./trip-place";
import { outfitsHref, type TripSpan, tripHref } from "./trip-views";

/** The page that was open last, for when a phone starts the app again. */
export const LEFT_KEY = "page-left";
/** There as long as the app is open, so only a fresh start goes anywhere. */
const STARTED_KEY = "app-started";

const markStarted = () => store("sessionStorage", STARTED_KEY, "yes");

/**
 * Remembers which page of a trip is open, with the day that was scrolled to,
 * which the address of the page does not follow. It draws nothing.
 */
export function RememberPage({
  spaceKey,
  tripId,
}: {
  spaceKey: string;
  tripId: string;
}) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  useEffect(() => {
    markStarted();
    const remember = () => {
      const kept = keptIn(tripId);
      const place = placeIn(kept);
      const isEveryDay = !/(^|&)(look|day)=/.test(search);
      const here = [
        place && tripHref(spaceKey, tripId, place),
        isEveryDay && outfitsHref(spaceKey, tripId, kept),
      ].find((href) => href && href.split("?")[0] === pathname);
      const href = here || `${pathname}${search && `?${search}`}`;
      store("localStorage", LEFT_KEY, JSON.stringify({ href, at: Date.now() }));
    };
    remember();
    // Leaving the app is the last moment it is sure to be told about.
    document.addEventListener("visibilitychange", remember);
    return () => document.removeEventListener("visibilitychange", remember);
  }, [spaceKey, tripId, pathname, search]);
  return null;
}

const isOnHomeScreen = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  ("standalone" in navigator && navigator.standalone === true);

/**
 * On the list of trips, where the home screen icon starts the app. A fresh
 * start goes on to the page that was open a while ago, or else to the one
 * trip there is to open. A tap back to the list stays on the list.
 */
export function ReopenApp({
  spaceKey,
  trips,
}: {
  spaceKey: string;
  trips: TripSpan[];
}) {
  const router = useRouter();
  const today = useToday();
  useEffect(() => {
    if (!today || !isOnHomeScreen()) return;
    if (readStored("sessionStorage", STARTED_KEY)) return;
    markStarted();
    const left = readLeft(readStored("localStorage", LEFT_KEY));
    const trip = tripToOpen(trips, today);
    const href =
      whereToReopen(left, Date.now(), routes.space(spaceKey)) ??
      (trip && homeHref(spaceKey, trip, today));
    if (href) router.replace(href);
  }, [router, spaceKey, trips, today]);
  return null;
}
