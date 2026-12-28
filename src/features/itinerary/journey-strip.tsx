import type { ReactNode } from "react";
import { legMinutes } from "@/features/travel/legs";
import { formatDrive } from "@/features/travel/timing";
import type { Activity } from "@/lib/database.types";
import { formatTime } from "@/lib/dates";

/** Where a leg is going, from its name: "Train to Waterbury" is "Waterbury". */
function destination(title: string): string | null {
  return /\bto\s+(?:the\s+)?(\S.*)$/i.exec(title)?.[1] ?? null;
}

/**
 * A train, flight, bus or shuttle with a time to leave and a time to
 * arrive, drawn the way a ticket shows it: the two times at either end of a
 * line, how long it takes on the line, and the two places underneath.
 * Made of spans, since it sits inside the plan's button.
 */
export function JourneyStrip({
  activity,
  children,
}: {
  activity: Pick<
    Activity,
    "title" | "location" | "start_time" | "end_time" | "status" | "entry"
  >;
  /** Goes under the tear line, such as whether it is booked. */
  children?: ReactNode;
}) {
  const minutes = legMinutes(activity);
  if (minutes === null || !activity.start_time || !activity.end_time) {
    return <>{children}</>;
  }
  // Nothing to put under a tear line leaves a plain stub.
  const foot = activity.status === "booked" || activity.entry;
  const to = destination(activity.title);
  // A plan's place is usually where it starts ("Penn Station"), but for a
  // ride back it is where it ends. Only name it as the start when it is not
  // also the place the title is heading for.
  const place = activity.location?.toLowerCase();
  const heading = to?.toLowerCase();
  const from =
    place && heading && (place.includes(heading) || heading.includes(place))
      ? null
      : activity.location;
  return (
    // Sized by its own width, not the screen's: on a narrow plan the line
    // drops under the two times, so the journey time is never squeezed.
    <span className="@container mt-2 -mr-7 block rounded-2xl border border-line bg-card">
      <span className="grid px-3.5 pt-3 pb-3 grid-cols-[auto_1fr_auto] items-center gap-x-2.5 gap-y-1">
        <span className="col-start-1 row-start-1 font-semibold whitespace-nowrap tabular-nums text-foreground">
          <span className="sr-only">Leaves </span>
          {formatTime(activity.start_time)}
        </span>
        <span className="col-start-3 row-start-1 text-right font-semibold whitespace-nowrap tabular-nums text-foreground">
          <span className="sr-only">, arrives </span>
          {formatTime(activity.end_time)}
        </span>
        <span
          className="col-span-3 row-start-2 flex min-w-0 items-center gap-1.5 @sm:col-span-1 @sm:col-start-2 @sm:row-start-1"
          aria-hidden
        >
          <span className="size-1.5 shrink-0 rounded-full bg-foreground/60" />
          <span className="h-px min-w-3 flex-1 bg-foreground/25" />
          <span className="shrink-0 text-xs whitespace-nowrap text-muted-foreground">
            {formatDrive(minutes)}
          </span>
          <span className="h-px min-w-3 flex-1 bg-foreground/25" />
          <span className="size-1.5 shrink-0 rounded-full bg-foreground/60" />
        </span>
        {/* Names are shown whole: they wrap, each in its own half. */}
        <span className="as-typed col-span-3 grid grid-cols-2 gap-4 text-sm text-muted-foreground">
          <span className="min-w-0 break-words">{from}</span>
          <span className="min-w-0 text-right break-words">{to}</span>
        </span>
        <span className="sr-only">, {formatDrive(minutes)} in all</span>
      </span>
      {foot && (
        <span className="relative block border-t border-line border-dashed px-3.5 py-2.5">
          {/* The two bites out of a ticket's edge, at its tear line. */}
          <span
            aria-hidden
            className="absolute -top-1.5 -left-[7px] size-3 rounded-full border border-line bg-background [clip-path:inset(0_0_0_50%)]"
          />
          <span
            aria-hidden
            className="absolute -top-1.5 -right-[7px] size-3 rounded-full border border-line bg-background [clip-path:inset(0_50%_0_0)]"
          />
          {children}
        </span>
      )}
    </span>
  );
}
