"use client";

import { CalendarPlus } from "lucide-react";
import { useSyncExternalStore } from "react";
import { frost } from "@/components/kit/day";
import { Sheet } from "@/components/sheet";
import { cn } from "@/lib/utils";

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
      title="In my calendar"
      triggerClassName={cn(
        frost("button"),
        "press flex h-12 w-full items-center justify-center gap-2 rounded-2xl font-semibold",
      )}
      trigger={
        <>
          <CalendarPlus className="size-5" aria-hidden />
          <span>Add this trip to my calendar</span>
        </>
      }
    >
      <p>
        Your Calendar app opens and asks. Choose <b>Subscribe</b>, and every
        plan of this trip shows there, also what you add or change later.
      </p>
      <p className="mt-2 text-sm text-muted-foreground">
        How soon a change shows is up to the Calendar app. Nothing you do there
        changes the trip. The calendar holds your private link, so don’t share
        that calendar with anyone who isn’t coming along.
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
