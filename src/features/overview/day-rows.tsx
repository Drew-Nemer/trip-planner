import { CalendarDays, Check, ChevronRight } from "lucide-react";
import Link from "next/link";
import { CheckToggle } from "@/components/check-toggle";
import { Hanger } from "@/components/icons";
import { Sheet } from "@/components/sheet";
import { setPacked } from "@/features/packing/actions";
import { PersonTag } from "@/features/spaces/person-tag";
import type { Person } from "@/lib/database.types";
import { formatMonthDay, formatTime, formatWeekday } from "@/lib/dates";
import { routes } from "@/lib/routes";
import { DayName } from "./day-name";
import type { DayReadiness } from "./readiness";

/** Where a day stands against the suitcase, as a small tag with a word. */
function PackedTag({ day }: { day: DayReadiness }) {
  if (day.pieces === 0) return null;
  return day.toPack > 0 ? (
    <span className="shrink-0 rounded-full bg-hot/10 px-2.5 py-1 text-xs font-semibold text-hot">
      {day.toPack} to pack
    </span>
  ) : (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success/15 px-2.5 py-1 text-xs font-semibold text-success">
      <Check className="size-3.5" strokeWidth={3} aria-hidden />
      Packed
    </span>
  );
}

/**
 * The trip one line per day: how much is planned, how much of it has an
 * outfit, and whether those outfits are in the bag. A day opens in a panel
 * that lists each plan with what is worn for it, where the pieces can be
 * ticked off. It informs; it never asks for anything.
 */
export function DayRows({
  days,
  people,
  spaceKey,
  tripId,
}: {
  days: DayReadiness[];
  people: Person[];
  spaceKey: string;
  tripId: string;
}) {
  return (
    <section
      aria-labelledby="days-heading"
      data-tour="overview-days"
      className="space-y-3"
    >
      <h2 id="days-heading" className="font-display text-xl">
        Day by day
      </h2>
      <ul className="card divide-y divide-border overflow-hidden">
        {days.map((day) => {
          const name = `${formatWeekday(day.day)}, ${formatMonthDay(day.day)}`;
          return (
            <li key={day.day}>
              <Sheet
                title={name}
                triggerLabel={`${name}: ${day.plans.length} plans, ${day.dressed} with an outfit, ${day.toPack} pieces to pack`}
                triggerClassName="flex min-h-14 w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-accent active:bg-accent"
                trigger={
                  <>
                    <DayName day={day.day} />
                    <span className="flex min-w-0 flex-1 items-center gap-3.5 text-sm text-muted-foreground">
                      {day.plans.length === 0 ? (
                        "Free day"
                      ) : (
                        <>
                          <span className="inline-flex items-center gap-1.5">
                            <CalendarDays className="size-4" aria-hidden />
                            {day.plans.length}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Hanger className="size-4" aria-hidden />
                            {day.dressed}
                          </span>
                        </>
                      )}
                    </span>
                    <PackedTag day={day} />
                    <ChevronRight
                      className="size-4 shrink-0 text-muted-foreground"
                      aria-hidden
                    />
                  </>
                }
              >
                {day.plans.length === 0 ? (
                  <p className="text-muted-foreground">
                    Nothing is planned for this day yet.
                  </p>
                ) : (
                  <ol className="divide-y divide-border">
                    {day.plans.map((plan) => (
                      <li key={plan.id} className="py-3 first:pt-0">
                        <p className="flex items-baseline gap-2">
                          <span className="font-semibold">{plan.title}</span>
                          {plan.start_time && (
                            <span className="text-sm text-muted-foreground">
                              {formatTime(plan.start_time)}
                            </span>
                          )}
                        </p>
                        {plan.outfits.length === 0 && (
                          <p className="text-sm text-muted-foreground">
                            No outfit picked
                          </p>
                        )}
                        {plan.outfits.map((outfit) => (
                          <div key={outfit.id} className="mt-1.5">
                            <p className="flex items-center gap-2 text-sm">
                              <Link
                                href={routes.outfit(
                                  spaceKey,
                                  tripId,
                                  outfit.id,
                                )}
                                className="inline-flex items-center gap-1.5 font-medium underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground"
                              >
                                <Hanger className="size-4" aria-hidden />
                                {outfit.name}
                              </Link>
                              <PersonTag
                                people={people}
                                personId={outfit.person_id}
                              />
                            </p>
                            {outfit.pieces.length === 0 ? (
                              <p className="text-sm text-muted-foreground">
                                No pieces in it yet
                              </p>
                            ) : (
                              <ul className="-ml-2.5">
                                {outfit.pieces.map((piece) => (
                                  <li
                                    key={piece.id}
                                    className="flex items-center"
                                  >
                                    <CheckToggle
                                      checked={piece.packed}
                                      onChange={setPacked.bind(
                                        null,
                                        spaceKey,
                                        piece.id,
                                      )}
                                      label={`${piece.name} packed`}
                                    />
                                    <span
                                      className={
                                        piece.packed
                                          ? "text-muted-foreground line-through"
                                          : ""
                                      }
                                    >
                                      {piece.name}
                                    </span>
                                    {piece.bag && (
                                      <span className="ml-2 truncate text-xs text-muted-foreground">
                                        {piece.bag}
                                      </span>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        ))}
                      </li>
                    ))}
                  </ol>
                )}
                <p className="mt-4 flex flex-wrap gap-2">
                  <Link
                    href={routes.trip(spaceKey, tripId)}
                    className="btn btn-quiet"
                  >
                    Open the plan
                  </Link>
                  <Link
                    href={routes.packing(spaceKey, tripId)}
                    className="btn btn-quiet"
                  >
                    Open packing
                  </Link>
                </p>
              </Sheet>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
