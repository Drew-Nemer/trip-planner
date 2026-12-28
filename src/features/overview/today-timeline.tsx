"use client";

import { BedDouble, Sunrise } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useTransition } from "react";
import { saved } from "@/components/save-failed";
import type { Now } from "@/components/use-now";
import { formatDrive } from "@/features/travel/timing";
import { formatTime } from "@/lib/dates";
import { PlanLinks } from "./plan-links";
import type { PlanView } from "./plan-view";
import { formatCountdown, leaveCue, splitDay, toMinutes } from "./timeline";

type Tone = "past" | "now" | "next" | "later";

const DOTS: Record<Tone, string> = {
  past: "bg-border",
  now: "bg-brand ring-4 ring-brand-soft",
  next: "border-2 border-brand bg-card",
  later: "border-2 border-muted-foreground/40 bg-card",
};

/** One row of the day: the time, a dot on the line, and what it is. */
function Row({
  tone,
  when,
  children,
}: {
  tone: Tone;
  when: ReactNode;
  children: ReactNode;
}) {
  return (
    <li className="group grid grid-cols-[4.25rem_0.75rem_minmax(0,1fr)] gap-x-3 py-2.5">
      <span className="pt-px text-right text-sm text-muted-foreground tabular-nums">
        {when}
      </span>
      <span aria-hidden className="relative flex justify-center">
        <span className="absolute -top-2.5 -bottom-2.5 w-px bg-border group-first:top-2 group-last:bottom-auto group-last:h-5" />
        <span
          className={`relative mt-1.5 size-2.5 rounded-full ${DOTS[tone]}`}
        />
      </span>
      <div className="min-w-0">{children}</div>
    </li>
  );
}

/**
 * The last day's way into packing again. The first tap starts the ticks for
 * the way home and opens the list; after that it says how far it has got.
 */
function HeadingHome({
  packingHref,
  packedForHome,
  onRepack,
}: {
  packingHref: string;
  packedForHome: string | null;
  onRepack: () => Promise<unknown>;
}) {
  const router = useRouter();
  const [starting, startTransition] = useTransition();
  const row =
    "flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-accent";
  const inside = (
    <>
      <Sunrise className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span>
        <span className="mr-2 text-muted-foreground">Heading home</span>
        {packedForHome ?? "Repack for the way back"}
      </span>
    </>
  );
  if (packedForHome !== null) {
    return (
      <Link href={packingHref} className={row}>
        {inside}
      </Link>
    );
  }
  return (
    <button
      type="button"
      disabled={starting}
      className={`${row} cursor-pointer disabled:opacity-60`}
      onClick={() =>
        startTransition(async () => {
          if (await saved(onRepack)) router.push(packingHref);
        })
      }
    >
      {inside}
    </button>
  );
}

/**
 * Today on the trip: what is on, what is next and when to leave for it, and
 * the rest of the day. It follows the clock and never asks what happened.
 */
export function TodayTimeline({
  plans,
  now,
  staying,
  tomorrow,
  lastDay,
  planHref,
  packingHref,
  packedForHome,
  onRepack,
}: {
  /** Today's plans. */
  plans: PlanView[];
  now: Now;
  /** Where the travellers sleep tonight. */
  staying: string[];
  /** The first thing on tomorrow, when the trip goes on. */
  tomorrow: PlanView | null;
  lastDay: boolean;
  planHref: string;
  packingHref: string;
  /** How far packing to go home has got, or null before it is started. */
  packedForHome: string | null;
  /** Starts the ticks for the way home. */
  onRepack: () => Promise<unknown>;
}) {
  const split = splitDay(plans, now.minutes);
  const ahead = split.now.length + (split.next ? 1 : 0) + split.later.length;
  const firm = ahead + split.earlier.length + split.anytime.length;
  const next = split.next;
  const getReady =
    next?.drive?.getReadyBy && toMinutes(next.drive.getReadyBy) > now.minutes
      ? `Get ready from ${formatTime(next.drive.getReadyBy)}`
      : null;

  return (
    <section aria-labelledby="today-heading" className="card overflow-hidden">
      <header className="flex items-baseline justify-between gap-3 px-4 pt-3.5">
        <h2 id="today-heading" className="font-display text-xl">
          Today
        </h2>
        <Link
          href={planHref}
          className="text-sm font-medium underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground"
        >
          Whole plan
        </Link>
      </header>

      {firm === 0 ? (
        <p className="px-4 pt-1 pb-4 text-muted-foreground">
          Nothing planned today.
          {split.maybes.length > 0 &&
            ` ${split.maybes.length} ${split.maybes.length === 1 ? "idea" : "ideas"} to pick from on the Plan page.`}
        </p>
      ) : (
        <ol className="px-4 pt-1 pb-2">
          {split.earlier.length > 0 && (
            <Row tone="past" when="Earlier">
              <p className="truncate text-muted-foreground">
                {split.earlier.map((plan) => plan.title).join(" · ")}
              </p>
            </Row>
          )}
          {split.now.map((plan) => (
            <Row
              key={plan.id}
              tone="now"
              when={
                <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-semibold text-brand-foreground">
                  Now
                </span>
              }
            >
              <p className="font-semibold">{plan.title}</p>
              {plan.end_time && (
                <p className="text-sm text-muted-foreground">
                  Until {formatTime(plan.end_time)}
                </p>
              )}
              <PlanLinks plan={plan} />
            </Row>
          ))}
          {next && (
            <Row tone="next" when={formatTime(next.start_time as string)}>
              <p className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-semibold">{next.title}</span>
                <span className="text-sm font-medium text-brand">
                  {formatCountdown(
                    toMinutes(next.start_time as string) - now.minutes,
                  )}
                </span>
              </p>
              {next.drive && (
                <p className="text-sm text-muted-foreground">
                  {[
                    leaveCue(next.drive.leaveBy, now.minutes),
                    `${formatDrive(next.drive.minutes)} from ${next.drive.from}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
              {getReady && (
                <p className="text-sm text-muted-foreground">{getReady}</p>
              )}
              <PlanLinks plan={next} directions />
            </Row>
          )}
          {split.later.map((plan) => (
            <Row
              key={plan.id}
              tone="later"
              when={formatTime(plan.start_time as string)}
            >
              <p>{plan.title}</p>
              {plan.drive?.leaveBy && (
                <p className="text-sm text-muted-foreground">
                  Leave by {formatTime(plan.drive.leaveBy)}
                </p>
              )}
            </Row>
          ))}
          {split.anytime.map((plan) => (
            <Row key={plan.id} tone="later" when="Any time">
              <p>{plan.title}</p>
            </Row>
          ))}
        </ol>
      )}

      {firm > 0 && ahead === 0 && split.anytime.length === 0 && (
        <p className="px-4 pb-3 text-sm text-muted-foreground">
          That is everything planned for today.
        </p>
      )}

      <ul className="divide-y divide-border border-t border-border text-sm">
        {staying.length > 0 && (
          <li className="flex items-center gap-3 px-4 py-2.5">
            <BedDouble
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden
            />
            <span>
              <span className="mr-2 text-muted-foreground">Tonight</span>
              {staying.join(", ")}
            </span>
          </li>
        )}
        {lastDay ? (
          <li>
            <HeadingHome
              packingHref={packingHref}
              packedForHome={packedForHome}
              onRepack={onRepack}
            />
          </li>
        ) : (
          <li className="flex items-center gap-3 px-4 py-2.5">
            <Sunrise
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden
            />
            <span className="min-w-0 truncate">
              <span className="mr-2 text-muted-foreground">Tomorrow</span>
              {tomorrow
                ? `${tomorrow.title}${tomorrow.start_time ? `, ${formatTime(tomorrow.start_time)}` : ""}`
                : "Nothing planned yet"}
            </span>
          </li>
        )}
      </ul>
    </section>
  );
}
