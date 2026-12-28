"use client";

import { Check, ChevronDown, ChevronRight, ListChecks } from "lucide-react";
import Link from "next/link";
import { useToday } from "@/components/use-today";
import type { Activity, Trip } from "@/lib/database.types";
import { beforeYouGo, findingHref } from "./before-you-go";
import type { TripFinding } from "./trip-check";

const SUMMARY =
  "flex cursor-pointer list-none items-center gap-3 transition-colors hover:bg-accent focus-visible:-outline-offset-4 [&::-webkit-details-marker]:hidden";

/**
 * One calm line that says whether anything on the trip still needs a look.
 * Tapping it opens the list, and each line of the list opens its plan. It is
 * folded to begin with, and gives no score.
 */
export function BeforeYouGoCard({
  trip,
  activities,
  planHref,
}: {
  trip: Pick<Trip, "start_date" | "end_date">;
  activities: Activity[];
  /** The Plan page, such as `routes.trip(spaceKey, tripId)`. */
  planHref: string;
}) {
  const today = useToday();
  const block = beforeYouGo(trip, activities, today);
  if (!block) return null;
  const { line, pressing, notes } = block;
  const clear = pressing.length === 0;

  const icon = (
    <span
      className={`grid size-10 shrink-0 place-items-center rounded-full ${clear ? "bg-brand-soft text-brand" : "bg-secondary"}`}
    >
      {clear ? (
        <Check className="size-5" aria-hidden />
      ) : (
        <ListChecks className="size-5" aria-hidden />
      )}
    </span>
  );

  // Nothing to open: the line stands on its own.
  if (clear && notes.length === 0) {
    return (
      <p className="card flex min-h-16 items-center gap-3 px-4 py-3 font-semibold">
        {icon}
        {line}
      </p>
    );
  }

  return (
    <details className="card group overflow-hidden">
      <summary className={`${SUMMARY} min-h-16 px-4 py-3`}>
        {icon}
        <span className="min-w-0 flex-1 text-balance font-semibold">
          {line}
        </span>
        <ChevronDown
          className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none"
          aria-hidden
        />
      </summary>
      {pressing.length > 0 && (
        <Findings findings={pressing} planHref={planHref} />
      )}
      {notes.length > 0 && (
        <div className="border-t border-border">
          <p className="px-4 pt-3 text-sm font-medium text-muted-foreground">
            Good to know, and fine to leave
          </p>
          <Findings findings={notes} planHref={planHref} quiet />
        </div>
      )}
    </details>
  );
}

function Findings({
  findings,
  planHref,
  quiet = false,
}: {
  findings: TripFinding[];
  planHref: string;
  /** Notes are drawn lighter than things to do. */
  quiet?: boolean;
}) {
  return (
    <ul
      className={
        quiet ? "pb-1" : "divide-y divide-border border-t border-border"
      }
    >
      {findings.map((finding) => (
        <li key={`${finding.kind}-${finding.day}-${finding.planIds.join()}`}>
          <Link
            href={findingHref(planHref, finding)}
            className={`flex min-h-11 items-center gap-3 px-4 transition-colors hover:bg-accent focus-visible:-outline-offset-4 active:bg-accent ${quiet ? "py-1.5 text-sm text-muted-foreground" : "py-3"}`}
          >
            <span className="min-w-0 flex-1 text-pretty">{finding.text}</span>
            <ChevronRight
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}
