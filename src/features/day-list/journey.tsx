import { legMinutes } from "@/features/travel/legs";
import { formatDrive } from "@/features/travel/timing";
import type { Activity } from "@/lib/database.types";
import { formatTime } from "@/lib/dates";
import { SKY_SOFT, shortClock } from "./row-style";

/** Where a leg is going, from its name: "Train to Waterbury" is "Waterbury". */
function destination(title: string): string | null {
  return /\bto\s+(?:the\s+)?(\S.*)$/i.exec(title)?.[1] ?? null;
}

/**
 * A train, flight, bus or shuttle with a time to leave and a time to
 * arrive, drawn the way a ticket shows it: the two times at either end of a
 * line, how long it takes on the line, and where it starts underneath.
 * Made of spans, since it sits inside the plan's button.
 */
export function Journey({
  plan,
}: {
  plan: Pick<Activity, "title" | "location" | "start_time" | "end_time">;
}) {
  const minutes = legMinutes(plan);
  if (minutes === null || !plan.start_time || !plan.end_time) return null;
  const to = destination(plan.title)?.toLowerCase();
  // A plan's place is usually where it starts ("Penn Station"), but for a
  // ride back it is where it ends. Only name it as the start when it is not
  // also the place the title is heading for.
  const place = plan.location?.split(",")[0].trim();
  const from =
    place &&
    !(
      to &&
      (place.toLowerCase().includes(to) || to.includes(place.toLowerCase()))
    )
      ? place
      : null;
  return (
    <span className="mt-0.5 block text-[0.845rem] leading-[1.125rem]">
      <span className="flex items-center gap-1.5 font-extrabold tabular-nums">
        <span aria-hidden>{shortClock(plan.start_time)}</span>
        <span className="sr-only">
          Leaves {formatTime(plan.start_time)}, arrives{" "}
          {formatTime(plan.end_time)}, {formatDrive(minutes)} in all
        </span>
        <span
          aria-hidden
          className="h-0.5 min-w-2 flex-1 rounded bg-current/25"
        />
        <span aria-hidden className={`font-semibold ${SKY_SOFT}`}>
          {formatDrive(minutes)}
        </span>
        <span
          aria-hidden
          className="h-0.5 min-w-2 flex-1 rounded bg-current/25"
        />
        <span aria-hidden>{shortClock(plan.end_time)}</span>
      </span>
      {from && (
        <span
          className={`as-typed block font-semibold break-words ${SKY_SOFT}`}
        >
          From {from}
        </span>
      )}
    </span>
  );
}
