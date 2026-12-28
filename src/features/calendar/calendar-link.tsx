"use client";

import { CalendarPlus } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Sheet } from "@/components/sheet";

const noop = () => () => {};

/**
 * Subscribes the phone's or computer's calendar to the trip, after saying
 * what is about to happen, since another app opens and asks questions. The
 * `webcal:` address makes Apple Calendar offer a subscription that stays up
 * to date, instead of a one-off import.
 */
export function CalendarLink({ path }: { path: string }) {
  // The site's address is only known in the browser.
  const host = useSyncExternalStore(
    noop,
    () => window.location.host,
    () => null,
  );
  return (
    <Sheet
      title="Add this trip to my calendar"
      triggerClassName="btn btn-quiet w-full justify-center"
      trigger={
        <>
          <CalendarPlus className="size-5" aria-hidden /> Add this trip to my
          calendar
        </>
      }
    >
      <ol className="list-decimal space-y-2 pl-5 marker:font-semibold">
        <li>The Calendar app opens and asks if you want to subscribe.</li>
        <li>Choose Subscribe. If it asks more, you can leave that as it is.</li>
        <li>The trip’s plans show in your calendar, beside everything else.</li>
      </ol>
      <p className="mt-3 text-sm text-muted-foreground">
        You do this once. Plans you add or change here later show up there by
        themselves. How soon is up to the Calendar app: on a Mac, that is
        Auto-refresh in the calendar’s own settings. Nothing you do there
        changes the trip.
      </p>
      <a
        href={host ? `webcal://${host}${path}` : path}
        className="btn btn-primary mt-5 w-full justify-center"
        onClick={(event) => event.currentTarget.closest("dialog")?.close()}
      >
        Open the Calendar app
      </a>
    </Sheet>
  );
}
