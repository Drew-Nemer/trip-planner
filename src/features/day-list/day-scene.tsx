import type { ReactNode } from "react";
import type { ToPack } from "@/features/board/stops";
import {
  type ItineraryDay,
  standsAt,
  stayPhrase,
  stayWord,
} from "@/features/itinerary/days";
import { type Glue, glueFor } from "@/features/itinerary/glue";
import { apart, type GoersOf } from "@/features/itinerary/goers";
import {
  isGettingReady,
  isMoment,
  isReturn,
  isTimeIn,
  isWayBack,
} from "@/features/itinerary/kinds";
import { looseEnd, partOfDay } from "@/features/itinerary/loose-time";
import { overAt } from "@/features/itinerary/over";
import { type Show, shows } from "@/features/itinerary/show";
import { isFixed } from "@/features/itinerary/slots";
import key from "@/features/pictures/objects/key.webp";
import { placeToSleep } from "@/features/pictures/place-to-sleep";
import { OBJECTS } from "@/features/pictures/set";
import { planObject } from "@/features/plan-panel/track";
import type { Night } from "@/features/sky/nights";
import type { SunTimes } from "@/features/sky/sun";
import { farWords } from "@/features/travel/far";
import { journeyWords, type PlanTiming } from "@/features/travel/timing";
import type { DayEnds } from "@/features/travel/ways";
import type { Stamp } from "@/lib/clock";
import type { Activity, Person, Trip } from "@/lib/database.types";
import {
  addDays,
  daysBetween,
  formatMonthDay,
  formatTime,
  formatWeekday,
} from "@/lib/dates";
import { routes } from "@/lib/routes";
import { DaySky } from "./day-sky";
import { PlanBar } from "./plan-bar";
import { MOST_STANDING, toClock, toMinutes } from "./row-style";
import {
  type Bar,
  isEarlier,
  looseUntil,
  type SceneRow,
  withEnds,
  withLine,
} from "./scene";
import { sideBySide, whoIn } from "./side-by-side";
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
  /** Those of them with clothes in them. */
  wornFor: (plan: Activity) => string[];
  /** Pieces of those outfits still to pack; 0 until the plan is near. */
  toPackFor: (plan: Activity) => ToPack[];
  /** What doesn't work about a plan, in a few words, or null. */
  problemWith: (plan: Activity) => string | null;
  /** Who goes to a plan, so two for different people are no clash. */
  goersOf: GoersOf;
  /** Their names. */
  namesOf: (plan: Activity) => string[];
  /** Where a day starts and ends, and the ways between that and its plans. */
  endsOf: (day: string) => DayEnds;
  /** The names of the places they stay in on this trip. */
  stays: string[];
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
    const at = other ? standsAt(other) : null;
    if (!stay.end_time || !other || at === null) return false;
    const out = toMinutes(stay.end_time);
    // One for "the morning" has no real time to go first with.
    const goesFirst = other.start_time && other.category !== "travel";
    return goesFirst ? at <= out : at < out;
  };
  return !after(plan) && (planBefore === undefined || after(planBefore));
}

/** When a plan ends, if that is known. An end before the start is tomorrow. */
function endOf({ start_time, end_time }: Activity): number | null {
  if (!start_time || !end_time) return null;
  const end = toMinutes(end_time);
  return end > toMinutes(start_time) ? end : 24 * 60;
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
  const pairs = sideBySide(plans, facts.goersOf);

  // Packing up is worth offering from the evening before, on that way out.
  const away = facts.today === null ? null : daysBetween(facts.today, plan.day);
  const packUp =
    away === 0 || away === 1
      ? routes.leaving(spaceKey, trip.id, { day: plan.day })
      : undefined;
  const addCheckOut = (stay: Activity) => {
    const key = `out-${stay.id}`;
    // Two plans at that very hour may both have it before them.
    if (key in nodes) return;
    add(
      {
        key,
        type: "line",
        at: stay.end_time ? toMinutes(stay.end_time) : null,
        isPlan: true,
        addsTimeTo: stay.end_time ? undefined : stay.id,
      },
      <SkyLine
        picture={OBJECTS.suitcase}
        isPlan
        opens={stay.id}
        // Its way there is last night's.
        night={addDays(plan.day, -1)}
        href={packUp}
        aside={packUp && <PackUp />}
      >
        <Name>Check out, {inSentence(stay)}</Name>
      </SkyLine>,
    );
  };

  /** "the lodge" or "home", when that is what they leave for a plan. */
  const baseIn = ({ from }: PlanTiming): string | null =>
    from === "home" ? from : facts.stays.includes(from) ? stayWord(from) : null;
  /** " from the rink", unless that is the plan they are at right before. */
  const measuredFrom = (
    activity: Activity,
    { from, fromId }: PlanTiming,
  ): string => {
    const goers = facts.goersOf(activity);
    const before = happening
      .slice(0, happening.indexOf(activity))
      .findLast(
        (other) =>
          !isTimeIn(other) &&
          other.status !== "skipped" &&
          !apart(facts.goersOf(other), goers),
      );
    return before?.id === fromId ? "" : ` from ${from}`;
  };
  // The line about leaving home is also the way to the bags.
  let leftHome = false;

  plans.forEach((activity, index) => {
    for (const stay of checkingOut) {
      if (comesBefore(stay, activity, plans[index - 1])) addCheckOut(stay);
    }
    const before = plans[index - 1];
    const first = before && pairs.get(before.id) === activity ? before : null;
    const paired = first !== null || pairs.has(activity.id);
    const between = glue.get(activity.id);
    if (between && !narrowed) {
      addBetween(
        activity,
        between,
        timings.get(activity.id),
        paired ? facts.namesOf(activity).join(" and ") : null,
        first,
      );
    }
    // The second of two that share a row came with the first.
    if (!first) addPlan(activity, pairs.get(activity.id));
  });
  for (const stay of checkingOut) {
    const placed = plans.some((_, index) =>
      comesBefore(stay, plans[index], plans[index - 1]),
    );
    if (!placed) addCheckOut(stay);
  }
  for (const maybe of maybes) addPlan(maybe);

  /** What comes before a plan: time to spare, getting ready, setting off. */
  function addBetween(
    activity: Activity,
    { free, wait, readyAt, changing, leaveAt }: Glue,
    timing: PlanTiming | undefined,
    /** Whose it is, when somebody else has a plan in the same hour. */
    who: string | null,
    /** The plan it shares a row with, which is there already. */
    beside: Activity | null,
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
      const ends = until - free.minutes;
      // What has no hour, only a part of the day, takes some of it.
      const last = rows.findLastIndex((row) => row.at !== null);
      const loose = looseUntil(rows.slice(last + 1)) ?? ends;
      const at = Math.max(ends, loose);
      if (at < until) {
        add({
          key: `free-${activity.id}`,
          type: "open",
          at,
          until,
          known: free.known && at === ends,
          waiting: false,
          first: false,
        });
      }
    }
    const line = (kind: string, clock: string | null, node: ReactNode) => {
      const key = `${kind}-${activity.id}`;
      const at = clock ? toMinutes(clock) : null;
      // With no time to leave by, it goes where its plan goes.
      const stands = standsAt(activity);
      const row = { key, type: "line" as const, at, stands };
      const shared = beside
        ? rows.findIndex((other) => other.key === `plan-${beside.id}`)
        : -1;
      // What comes before either of two plans stands above them both.
      rows =
        shared < 0 || isEarlier(rows, at)
          ? withLine(rows, row)
          : rows.toSpliced(shared, 0, row);
      nodes[key] = node;
    };
    // Right above its plan the line needs no name; above another it does.
    const early = isEarlier(rows, opens ? toMinutes(opens) : null);
    const named = (word: string) => (
      <span className={early && !who ? "" : "sr-only"}>
        {" "}
        {word} {activity.title}
      </span>
    );
    /** "June: get changed". */
    const said = (words: string) =>
      who ? `${who}: ${words[0].toLowerCase()}${words.slice(1)}` : words;
    if (readyAt) {
      line(
        "ready",
        readyAt,
        <SkyLine picture={OBJECTS.ready} opens={activity.id}>
          {said(changing ? "Get changed" : "Get ready")}
          {named("for")}
        </SkyLine>,
      );
    }
    // A way back is itself the line that says how long it takes.
    if (timing && !isWayBack(activity)) {
      const base = baseIn(timing);
      const packs = first && base === "home" && leaveAt ? packUp : undefined;
      if (packs) leftHome = true;
      // Said when they get there late, which is let off or called fine.
      const there = leaveAt ? toMinutes(leaveAt) + timing.travelMinutes : null;
      const far = farWords(timing.far);
      line(
        "leave",
        leaveAt,
        <SkyLine
          href={packs}
          aside={packs && <PackUp />}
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
          {leaveAt
            ? said(base ? `Leave ${base}, ` : "Leave, ")
            : who && `${who}: `}
          <span className="whitespace-nowrap">
            {journeyWords({ ...timing, spareMinutes: null, guess: false })}
          </span>
          {!leaveAt && ` from ${timing.from}`}
          {there !== null && start !== null && there > start && (
            <>
              ,{" "}
              <span className="whitespace-nowrap">
                there {formatTime(toClock(there))}
              </span>
            </>
          )}
          {far && (
            <Far>
              {far}
              {leaveAt && !base && measuredFrom(activity, timing)}
            </Far>
          )}
          {named("to")}
        </SkyLine>,
      );
    }
  }

  function addPlan(activity: Activity, other?: Activity) {
    const maybe = activity.status === "idea";
    const at = activity.start_time ? toMinutes(activity.start_time) : null;
    const stands = maybe ? null : standsAt(activity);
    if (isMoment(activity) && !maybe) {
      const key = `plan-${activity.id}`;
      const isPlan = !isGettingReady(activity);
      add(
        { key, type: "line", at, stands, isPlan },
        <Moment plan={activity} isPlan={isPlan} />,
      );
      return;
    }
    if (isWayBack(activity)) {
      const key = `plan-${activity.id}`;
      const timing = timings.get(activity.id);
      add(
        {
          key,
          type: "line",
          at: timing?.leaveBy ? toMinutes(timing.leaveBy) : at,
          stands,
        },
        <WayBackLine plan={activity} timing={timing} />,
      );
      return;
    }
    // Two that don't start together each say when they do.
    const withStart = other && other.start_time !== activity.start_time;
    const ends = [endOf(activity), other ? endOf(other) : 0];
    add({
      ...addBar(activity, other && { withStart }),
      type: "bar",
      // A maybe takes up no time: it waits at the end of the day.
      at: maybe ? null : at,
      stands,
      until: ends.reduce(
        (last, end) =>
          last === null || end === null ? null : Math.max(last, end),
        maybe ? null : 0,
      ),
      maybe,
      part: maybe ? null : partOfDay(activity),
      partUntil: maybe ? null : looseEnd(activity),
      beside: other && addBar(other, { withStart }),
    });
  }

  /** Draws a plan, and says what its row has to know of it. */
  function addBar(activity: Activity, half?: { withStart?: boolean }): Bar {
    const key = `plan-${activity.id}`;
    const worn = facts.wornFor(activity);
    nodes[key] = (
      <PlanBar
        plan={activity}
        people={facts.people}
        worn={worn}
        withLooks={withLooks}
        spaceKey={facts.spaceKey}
        toPack={facts.toPackFor(activity)}
        problem={
          narrowed || activity.status === "idea"
            ? null
            : facts.problemWith(activity)
        }
        half={
          half && {
            withStart: Boolean(half.withStart),
            who: whoIn(activity.title, facts.namesOf(activity)),
          }
        }
      />
    );
    return {
      key,
      standing: withLooks ? Math.min(worn.length, MOST_STANDING) : 0,
      moves:
        activity.status !== "skipped" && !isFixed(activity, trip.travel_mode),
      overAt: overAt(activity, plan.activities),
      done: activity.status === "done",
    };
  }

  if (narrowed) return { rows, nodes };
  if (first && packUp && !leftHome && happening.length > 0) {
    const row: SceneRow = { key: "leaving-home", type: "line", at: null };
    rows.unshift(row);
    nodes[row.key] = (
      <SkyLine
        picture={placeToSleep({ title: "Home" })}
        href={packUp}
        aside={<PackUp />}
      >
        Leaving home
      </SkyLine>
    );
  }
  const end = lastEnd(happening);
  const placed = happening.filter(
    (a) => standsAt(a) !== null && a.status !== "skipped",
  );
  const starts = placed.find((a) => a.start_time);
  const goesHome = placed.at(-1);
  return {
    rows: withEnds(rows, sun, {
      last: end?.at,
      lastKnown: end?.known,
      // The way there starts the trip, and the way home ends it.
      coming: first && starts?.category === "travel",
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

/** A name that is too long for the line goes on below it. */
function Name({ after, children }: { after?: ReactNode; children: ReactNode }) {
  return (
    <span className="line-clamp-3">
      {children}
      {after}
    </span>
  );
}

/** On a line that goes to the bags and the last look around. */
function PackUp() {
  return (
    <span className="ml-auto shrink-0 rounded-[0.625rem] bg-[#302c7c]/9 px-2.5 text-[0.8125rem] leading-7.5 font-bold text-[#302c7c]">
      Pack up
    </span>
  );
}

/** How far it is, small under the line that says how long it takes. */
function Far({ children }: { children: ReactNode }) {
  return (
    <span className="line-clamp-2 text-[0.8125rem] leading-4 font-medium">
      {children}
    </span>
  );
}

/** Going back between two plans: "Back to the lodge, 7 min by taxi". */
function WayBackLine({
  plan,
  timing,
}: {
  plan: Activity;
  timing: PlanTiming | undefined;
}) {
  const skipped = plan.status === "skipped";
  const far = farWords(timing?.far);
  return (
    <SkyLine
      picture={placeToSleep({ title: plan.title })}
      opens={plan.id}
      tour="plan-move"
    >
      <span className={skipped ? "opacity-70" : ""}>
        <Name
          after={
            timing &&
            `, ${journeyWords({ ...timing, spareMinutes: null, guess: false })}`
          }
        >
          {plan.title}
        </Name>
        {far && <Far>{far}</Far>}
        {skipped && <span className="sr-only">, skipped</span>}
      </span>
    </SkyLine>
  );
}

/** A plan that is a point in the day: getting up, checking in. */
function Moment({
  plan,
  isPlan,
}: {
  plan: Activity;
  /** False for getting ready, which looks the same as when the app adds it. */
  isPlan: boolean;
}) {
  const skipped = plan.status === "skipped";
  const checkIn = plan.category === "lodging";
  return (
    <SkyLine
      // The place itself, with its photo, is at the end of the day.
      picture={checkIn ? key : planObject(plan)}
      own={!checkIn}
      isPlan={isPlan}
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
        {checkIn ? <Name>Check in, {inSentence(plan)}</Name> : plan.title}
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
  firstSteps,
  weather,
  above,
  deleted,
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
  /** What to begin with, on the first day of a trip with no plans. */
  firstSteps: ReactNode;
  /** "24° and snow". */
  weather: string | null;
  /** Under the day's name, such as the stops of the trip or a new town. */
  above?: ReactNode;
  /** What was deleted from this day, after its last plan. */
  deleted?: ReactNode;
  /** At the very end of the trip, on the land. */
  below?: ReactNode;
  /** The place they sleep in that night. */
  night: Night;
  /** What to do when they are behind, on the line of now. */
  late?: ReactNode;
  nowOnServer: Stamp | null;
}) {
  const { show, today } = facts;
  const { day, staying } = plan;
  const withStays = show === "all" || show === "stays";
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
      firstSteps={firstSteps}
      above={above}
      deleted={deleted}
      night={night}
      late={late}
      nowOnServer={nowOnServer}
    >
      {withStays && (
        <Tonight stays={staying} ends={facts.endsOf(day)} today={today} />
      )}
      {below}
    </DaySky>
  );
}
