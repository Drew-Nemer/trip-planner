import type { ReactNode } from "react";
import { addReturnToStay, deleteActivity } from "@/features/itinerary/actions";
import { BackToStay } from "@/features/itinerary/back-to-stay";
import { type ItineraryDay, stayPhrase } from "@/features/itinerary/days";
import { type Glue, glueFor } from "@/features/itinerary/glue";
import type { GoersOf } from "@/features/itinerary/goers";
import { isMoment, isReturn } from "@/features/itinerary/kinds";
import { partOfDay } from "@/features/itinerary/loose-time";
import { overAt } from "@/features/itinerary/over";
import { type Show, shows } from "@/features/itinerary/show";
import { isFixed } from "@/features/itinerary/slots";
import key from "@/features/pictures/objects/key.webp";
import { OBJECTS } from "@/features/pictures/set";
import { planObject } from "@/features/plan-panel/track";
import type { Night } from "@/features/sky/nights";
import type { SunTimes } from "@/features/sky/sun";
import {
  formatDrive,
  journeyWords,
  type PlanTiming,
} from "@/features/travel/timing";
import type { Stamp } from "@/lib/clock";
import type { Activity, Person, Trip } from "@/lib/database.types";
import {
  addDays,
  daysBetween,
  formatMonthDay,
  formatWeekday,
} from "@/lib/dates";
import { routes } from "@/lib/routes";
import { DaySky } from "./day-sky";
import { PlanBar } from "./plan-bar";
import { MOST_STANDING, toMinutes } from "./row-style";
import { isEarlier, type SceneRow, withEnds, withLine } from "./scene";
import { LineTag, SkyLine } from "./sky-line";
import { Tonight } from "./tonight";

/** What a day's rows are drawn from, for one trip. */
export type SceneFacts = {
  spaceKey: string;
  trip: Trip;
  /** Only this kind of plan, or everything. */
  show: Show;
  timings: Map<string, PlanTiming>;
  /** False while looks are hidden. */
  withLooks: boolean;
  /** Ids of the outfits picked for a plan. */
  wornFor: (plan: Activity) => string[];
  /** Pieces of those outfits still to pack; 0 until the plan is near. */
  toPackFor: (plan: Activity) => number;
  /** Who goes to a plan, so two for different people are no clash. */
  goersOf: GoersOf;
  people: Person[];
  /** Today where the traveller is, when that is known. */
  today: string | null;
};

/** Rows with what each one shows. A row of open sky is drawn by the day. */
export type BuiltRows = {
  rows: SceneRow[];
  nodes: Record<string, ReactNode>;
};

/** A plan with no end time is taken to be over an hour after it starts. */
const USUAL = 60;

/** Out later than this, the way back is worth planning. */
const LATE = 20 * 60;

/**
 * Whether a check-out belongs just above this plan: the plan is the first
 * one of the day that the check-out is not later than. At the same minute the
 * plan goes first, except a journey, which starts with leaving.
 */
function comesBefore(
  stay: Activity,
  plan: Activity,
  planBefore: Activity | undefined,
): boolean {
  const after = (other: Activity | undefined) => {
    if (!stay.end_time || !other?.start_time) return false;
    return other.category === "travel"
      ? other.start_time < stay.end_time
      : other.start_time <= stay.end_time;
  };
  return !after(plan) && (planBefore === undefined || after(planBefore));
}

/** What is wrong with when a plan is, in a few words, or null. */
function problemWith(glue: Glue | undefined): string | null {
  if (!glue) return null;
  if (glue.wait !== null && glue.wait < 0) {
    return `Leaves ${formatDrive(-glue.wait)} before the last one arrives`;
  }
  if (glue.wait === 0) return "Leaves just as the last one arrives";
  if (glue.overlap) {
    return `Overlaps ${glue.overlap.title} by ${formatDrive(glue.overlap.minutes)}`;
  }
  if (glue.late) {
    return `Time to leave ${formatDrive(glue.late.minutes)} before ${glue.late.title} ends`;
  }
  return null;
}

/** When the last thing of the day is over. */
function lastEnd(plans: Activity[]): { at: number; known: boolean } | null {
  let last: { at: number; known: boolean } | null = null;
  for (const plan of plans) {
    if (!plan.start_time || plan.status === "skipped") continue;
    const start = toMinutes(plan.start_time);
    const moment = isMoment(plan);
    const typed = !moment && plan.end_time ? toMinutes(plan.end_time) : null;
    // An end before the start is after midnight.
    const at =
      typed === null
        ? start + (moment ? 0 : USUAL)
        : typed > start
          ? typed
          : 24 * 60;
    if (!last || at >= last.at) last = { at, known: moment || typed !== null };
  }
  return last;
}

/**
 * Works out a day's rows in the order they are read: what is planned, and
 * between the plans what the app knows, such as free time and when to leave.
 */
export function buildRows(
  plan: ItineraryDay,
  facts: SceneFacts,
  sun: SunTimes,
  { first, last }: { first: boolean; last: boolean },
): BuiltRows {
  const { spaceKey, trip, show, timings, withLooks } = facts;
  const narrowed = show !== "all";
  let rows: SceneRow[] = [];
  const nodes: Record<string, ReactNode> = {};
  const add = (row: SceneRow, node?: ReactNode) => {
    rows.push(row);
    if (node) nodes[row.key] = node;
  };

  // The whole day in time order, which the lines between plans are worked
  // out from even while only one kind of plan is showing.
  const happening = plan.activities.filter((a) => a.status !== "idea");
  const plans = happening.filter((a) => shows(show, a));
  const maybes = plan.activities.filter(
    (a) => a.status === "idea" && shows(show, a),
  );
  // A check-out is part of a stay, so it shows with the stays.
  const checkingOut = !narrowed || show === "stays" ? plan.checkingOut : [];
  const glue = glueFor(happening, timings, facts.goersOf);

  // Packing up is worth offering from the evening before, on that way out.
  const away = facts.today === null ? null : daysBetween(facts.today, plan.day);
  const packUp =
    away === 0 || away === 1
      ? routes.leaving(spaceKey, trip.id, { day: plan.day })
      : undefined;
  const addCheckOut = (stay: Activity) =>
    add(
      {
        key: `out-${stay.id}`,
        type: "line",
        at: stay.end_time ? toMinutes(stay.end_time) : null,
      },
      <SkyLine
        picture={OBJECTS.suitcase}
        opens={stay.id}
        // Its way there is last night's.
        night={addDays(plan.day, -1)}
        // With no time yet, adding it is the thing to do.
        view={stay.end_time ? "plan" : "when"}
        href={packUp}
        aside={packUp && <PackUp />}
      >
        Check out of {inSentence(stay)}
        {!stay.end_time && ", add the time"}
      </SkyLine>,
    );

  plans.forEach((activity, index) => {
    for (const stay of checkingOut) {
      if (comesBefore(stay, activity, plans[index - 1])) addCheckOut(stay);
    }
    const between = glue.get(activity.id);
    if (between && !narrowed) {
      addBetween(activity, between, timings.get(activity.id));
    }
    addPlan(activity, narrowed ? null : problemWith(between));
  });
  for (const stay of checkingOut) {
    const placed = plans.some((_, index) =>
      comesBefore(stay, plans[index], plans[index - 1]),
    );
    if (!placed) addCheckOut(stay);
  }
  for (const maybe of maybes) addPlan(maybe, null);

  /** What comes before a plan: time to spare, getting ready, setting off. */
  function addBetween(
    activity: Activity,
    { free, wait, readyAt, changing, leaveAt }: Glue,
    timing: PlanTiming | undefined,
  ) {
    const start = activity.start_time ? toMinutes(activity.start_time) : null;
    const opens = readyAt ?? leaveAt ?? activity.start_time;
    if (start !== null && wait !== null && wait > 0) {
      add({
        key: `wait-${activity.id}`,
        type: "open",
        at: start - wait,
        until: start,
        known: true,
        waiting: true,
        first: false,
      });
    } else if (free && opens) {
      const until = toMinutes(opens);
      add({
        key: `free-${activity.id}`,
        type: "open",
        at: until - free.minutes,
        until,
        known: free.known,
        waiting: false,
        first: false,
      });
    }
    const line = (kind: string, clock: string | null, node: ReactNode) => {
      const key = `${kind}-${activity.id}`;
      const at = clock ? toMinutes(clock) : null;
      rows = withLine(rows, { key, type: "line", at });
      nodes[key] = node;
    };
    // Right above its plan the line needs no name; above another it does.
    const early = isEarlier(rows, opens ? toMinutes(opens) : null);
    const named = (word: string) => (
      <span className={early ? "" : "sr-only"}>
        {" "}
        {word} {activity.title}
      </span>
    );
    if (readyAt) {
      line(
        "ready",
        readyAt,
        <SkyLine picture={OBJECTS.ready} opens={activity.id}>
          {changing ? "Get changed" : "Get ready"}
          {named("for")}
        </SkyLine>,
      );
    }
    if (timing) {
      line(
        "leave",
        leaveAt,
        <SkyLine
          picture={
            timing.mode === "walk"
              ? OBJECTS.tour
              : planObject({
                  title: "",
                  category: "travel",
                  travel_mode: timing.mode,
                })
          }
          opens={activity.id}
        >
          {/* The time to spare, and whether this is a guess, are in the opened
              plan. With no time to leave by, where it is from says more. */}
          {leaveAt && "Leave, "}
          {journeyWords(
            { ...timing, spareMinutes: null, guess: false },
            leaveAt ? undefined : timing.from,
          )}
          {named("to")}
        </SkyLine>,
      );
    }
  }

  function addPlan(activity: Activity, problem: string | null) {
    const key = `plan-${activity.id}`;
    const maybe = activity.status === "idea";
    const at = activity.start_time ? toMinutes(activity.start_time) : null;
    if (isMoment(activity) && !maybe) {
      add({ key, type: "line", at }, <Moment plan={activity} />);
      return;
    }
    const worn = facts.wornFor(activity);
    const end = activity.end_time ? toMinutes(activity.end_time) : null;
    add(
      {
        key,
        type: "bar",
        // A maybe takes up no time: it waits at the end of the day.
        at: maybe ? null : at,
        until:
          maybe || end === null || at === null
            ? null
            : end > at
              ? end
              : 24 * 60,
        standing: withLooks ? Math.min(worn.length, MOST_STANDING) : 0,
        maybe,
        part: maybe ? null : partOfDay(activity),
        moves:
          activity.status !== "skipped" && !isFixed(activity, trip.travel_mode),
        overAt: overAt(activity, plan.activities),
        done: activity.status === "done",
      },
      <PlanBar
        plan={activity}
        people={facts.people}
        worn={worn}
        withLooks={withLooks}
        toPack={facts.toPackFor(activity)}
        problem={problem}
      />,
    );
  }

  if (narrowed) return { rows, nodes };
  if (first && packUp && happening.length > 0) {
    const row: SceneRow = { key: "leaving-home", type: "line", at: null };
    rows.unshift(row);
    nodes[row.key] = (
      <SkyLine picture={OBJECTS.house} href={packUp} aside={<PackUp />}>
        Leaving home
      </SkyLine>
    );
  }
  const end = lastEnd(happening);
  const timed = happening.filter((a) => a.start_time && a.status !== "skipped");
  const goesHome = timed.at(-1);
  return {
    rows: withEnds(rows, sun, {
      last: end?.at,
      lastKnown: end?.known,
      // The way there starts the trip, and the way home ends it.
      coming: first && timed[0]?.category === "travel",
      leaving:
        last &&
        goesHome?.category === "travel" &&
        (goesHome.goes_to === "home" || !isReturn(goesHome)),
    }),
    nodes,
  };
}

/** "the lodge" for "The lodge", and any other name as it is. */
const inSentence = (stay: Activity) =>
  stayPhrase(stay.title).replace(/^The /, "the ");

/** On a line that goes to the bags and the last look around. */
function PackUp() {
  return (
    <span className="ml-auto shrink-0 rounded-[0.625rem] border border-white/85 bg-white/86 px-2.5 text-[0.8125rem] leading-7.5 font-bold text-[#302c7c]">
      Pack up
    </span>
  );
}

/** Whether the day ends late and somewhere else than where they sleep. */
function endsAway(happening: Activity[], stay: Activity): boolean {
  const last = happening.findLast((plan) => plan.start_time);
  const end = last && lastEnd([last]);
  return Boolean(
    last?.location &&
      last.category !== "lodging" &&
      last.location !== stay.location &&
      !isReturn(last) &&
      end &&
      end.at > LATE,
  );
}

/** A plan that is a point in the day: getting up, checking in. */
function Moment({ plan }: { plan: Activity }) {
  const skipped = plan.status === "skipped";
  const checkIn = plan.category === "lodging";
  return (
    <SkyLine
      // The place itself, with its photo, is at the end of the day.
      picture={checkIn ? key : planObject(plan)}
      own={!checkIn}
      opens={plan.id}
      tour="plan-move"
      aside={
        plan.entry && !plan.entry_ready ? (
          <LineTag tone="to-do">{plan.entry} to get</LineTag>
        ) : plan.status === "booked" ? (
          <LineTag tone="settled">Booked</LineTag>
        ) : null
      }
    >
      <span className={skipped ? "opacity-70" : ""}>
        {checkIn ? `Check in at ${inSentence(plan)}` : plan.title}
        {skipped && <span className="sr-only">, skipped</span>}
      </span>
    </SkyLine>
  );
}

/**
 * One day of the plan, read from top to bottom under its own sky, ending in
 * the night and where they sleep.
 */
export function DayScene({
  plan,
  built,
  facts,
  sun,
  first,
  saysHow,
  weather,
  above,
  below,
  night,
  late,
  nowOnServer,
}: {
  plan: ItineraryDay;
  built: BuiltRows;
  facts: SceneFacts;
  sun: SunTimes;
  /** The day the page starts with, which opens under the title strip. */
  first: boolean;
  /** Says how to add a plan: on the first day of a trip with none. */
  saysHow: boolean;
  /** "24° and snow". */
  weather: string | null;
  /** Under the day's name, such as the stops of the trip or a new town. */
  above?: ReactNode;
  /** At the very end of the trip, on the land. */
  below?: ReactNode;
  /** The place they sleep in that night. */
  night: Night;
  /** What to do when they are behind, on the line of now. */
  late?: ReactNode;
  nowOnServer: Stamp | null;
}) {
  const { spaceKey, show } = facts;
  const { day, staying } = plan;
  const withStays = show === "all" || show === "stays";
  const happening = plan.activities.filter(
    (a) => a.status !== "idea" && a.status !== "skipped",
  );
  const lastStay = staying.at(-1);
  return (
    <DaySky
      day={day}
      name={`${formatWeekday(day)}, ${formatMonthDay(day)}`}
      weather={weather}
      sun={sun}
      rows={built.rows}
      nodes={built.nodes}
      worn={Object.fromEntries(
        facts.withLooks
          ? plan.activities.map((a) => [`plan-${a.id}`, facts.wornFor(a)])
          : [],
      )}
      first={first}
      saysHow={saysHow}
      above={above}
      night={night}
      late={late}
      nowOnServer={nowOnServer}
    >
      {withStays && (
        <Tonight
          stays={staying}
          day={day}
          wayBack={
            lastStay &&
            endsAway(happening, lastStay) && (
              <BackToStay
                stay={stayPhrase(lastStay.title)}
                onAdd={addReturnToStay.bind(null, spaceKey, lastStay.id, day)}
                onUndo={deleteActivity.bind(null, spaceKey)}
              />
            )
          }
        />
      )}
      {below}
    </DaySky>
  );
}
