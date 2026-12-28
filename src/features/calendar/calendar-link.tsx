"use client";

import { CalendarPlus } from "lucide-react";
import { useSyncExternalStore } from "react";

const noop = () => () => {};

/**
 * Subscribes the phone's or computer's calendar to the trip. The `webcal:`
 * address makes Apple Calendar offer a subscription that stays up to date,
 * instead of a one-off import.
 */
export function CalendarLink({ path }: { path: string }) {
  // The site's address is only known in the browser.
  const host = useSyncExternalStore(
    noop,
    () => window.location.host,
    () => null,
  );
  return (
    <a
      href={host ? `webcal://${host}${path}` : path}
      className="btn btn-quiet w-full justify-center"
    >
      <CalendarPlus className="size-5" /> Add this trip to my calendar
    </a>
  );
}
