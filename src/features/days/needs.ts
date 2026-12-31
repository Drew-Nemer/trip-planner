import {
  isOver,
  type Look,
  leftBehind,
  minutesOf,
  type Now,
  PACK_WITHIN,
  type Stop,
  type ToPack,
} from "@/features/board/stops";
import {
  type Fix,
  isAt,
  isAway,
  minutesLeft,
  pinOf,
} from "@/features/here/fix";
import { roomLeftOn } from "@/features/here/found";
import { isTimeIn } from "@/features/itinerary/kinds";
import { directionsLink, mapQuery } from "@/features/itinerary/maps";
import { stampOf } from "@/features/itinerary/over";
import {
  idOf,
  type Question,
  questionAt,
  questionsOn,
} from "@/features/leaving/asking";
import { type Leaving, leavingAt } from "@/features/leaving/leavings";
import { isDeparture, type Reached, type Said } from "@/features/leaving/steps";
import { rideWord } from "@/features/leaving/words";
import type { Where } from "@/features/now/where";
import { paintFor } from "@/features/outfits/croquis/croquis";
import { slotByName } from "@/features/outfits/garments";
import { isToPack } from "@/features/packing/leg";
import { whatFor } from "@/features/reminders/wording";
import { pointOf } from "@/features/travel/between";
import { departsBy } from "@/features/travel/spare";
import { formatDrive, isTheJourney, origins } from "@/features/travel/timing";
import type { WeatherSoon } from "@/features/weather/soon";
import { addMinutes, minutesTo, type Stamp, stampAt } from "@/lib/clock";
import type { Activity, Todo, Trip } from "@/lib/database.types";
import {
  addDays,
  daysBetween,
  formatMonthDay,
  formatTime,
  formatWeekday,
} from "@/lib/dates";
import type { Moment, TripDay } from "./moments";

/** What a card shows beside its words. */
export type NeedPicture =
  | { of: "piece"; piece: ToPack }
  | { of: "plan"; plan: Activity }
  | { of: "thing"; thing: "clock" | "suitcase" | "signpost" }
  | { of: "todo"; title: string }
  | { of: "weather"; code: number };

/** What the black button does. */
export type NeedAct =
  | { does: "place" }
  | { does: "pack"; piece: ToPack }
  | { does: "todo"; id: string }
  /** Yes, they are: checked in, checked out or there. `words` say it back. */
  | { does: "say"; plan: string; step: Reached; day: string; words: string }
  /** Lets the phone say so by itself from now on. */
  | { does: "locate" }
  /** These open something. The card goes once that settles it. */
  | { does: "go"; href: string }
  | { does: "map"; href: string }
  | { does: "open"; plan: string; view?: "outfits" | "when" }
  | { does: "check" };

/** One thing that needs her: a card in the pile. */
export type Need = {
  /** Stays the same for as long as it is the same thing to do. */
  id: string;
  /** It cannot wait behind the others. */
  first: boolean;
  /** When it matters. The soonest is on top. */
  at: Stamp;
  title: string;
  line: string | null;
  picture: NeedPicture;
  /** The word on the black button. */
  button: string;
  act: NeedAct;
  /**
   * It comes up once. Put off, with this word in place of "Later", or opened,
   * it is gone.
   */
  once?: string;
  /** The card that waits for as long as this one is there. */
  insteadOf?: string;
  /**
   * It came up because the one before it is done. It waits until the cards
   * before her are done, however soon it is.
   */
  follows?: boolean;
};

/** A day of leaving, with how the check for it stands. */
export type LeavingNeed = Leaving & {
  done: boolean;
  /** How many things can go in the evening before, and how many go in last. */
  tonight: number;
  last: number;
};

export type NeedFacts = {
  trip: Pick<Trip, "id" | "start_date" | "end_date" | "repacking_since">;
  now: Now;
  where: Where;
  /** The person whose days are on screen. */
  who: {
    id: string;
    days: TripDay[];
    plans: Activity[];
    links: { outfits: string };
  };
  looks: Record<string, Look>;
  /** What the day is about right now, for the clothes the weather asks after. */
  today: Moment | null;
  leavings: LeavingNeed[];
  /** What was said already: checked in, on board, there. */
  said: Said[];
  /** Where the check for a day of leaving opens. */
  leavingHref: (day: string) => string;
  /** The town each day is spent in, for the map. */
  townOn: (day: string) => string | undefined;
  todos: Todo[];
  /** How many things there are to check before they go. */
  checks: number;
  hasPlace: boolean;
  weather: WeatherSoon | null;
  /** Where this phone is, if they turned that on. It never leaves the phone. */
  here?: Fix | null;
  /** Nobody was asked about that yet, on a phone that can. */
  canLocate?: boolean;
};

/** "Leave by" shows up this long before, and goes in front from here on. */
const LEAVE_WITHIN = 120;
const LEAVE_FIRST = 30;
/** Time to be out of a room, once it is this close, is as pressing. */
const OUT_FIRST = 60;
/** To-dos due this many days ahead, or sooner. */
const DUE_WITHIN = 2;
/** Nobody has to know what to wear longer ahead than this. */
const LOOKS_WITHIN = 14;
/** From here on today is "tonight". */
const NIGHT = 17 * 60;

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "tonight", "tomorrow", "Sunday", "May 14". */
function dayWords(day: string, today: string, minutes?: number): string {
  const away = daysBetween(today, day);
  if (away === 0) {
    return minutes !== undefined && minutes >= NIGHT ? "tonight" : "today";
  }
  if (away === 1) return "tomorrow";
  return away > 0 && away < 7 ? formatWeekday(day) : formatMonthDay(day);
}

/** Words for clothes that are no name, so they lose their capital. */
const PLAIN =
  /^(long|short|warm|big|small|mini|midi|maxi|high|low|ankle|knee|chunky|fitted|wool|silk|satin|lace|velvet|leather|suede|denim|cotton|linen|cashmere|knit|fleece|thermal|quilted|puffer|striped|plaid|floral|leopard|zebra|statement|everyday|evening|winter|summer|rain|snow|ski|running|sports|strapless|seamless)\b/i;

/** "the gold necklace" for "Gold necklace", and "the Levi's" as it is. */
export function theThing(name: string): string {
  const [first] = name.split(" ");
  const plain =
    PLAIN.test(name) ||
    paintFor(first.toLowerCase()).colorKnown ||
    slotByName(first) !== null;
  const words = plain ? name.charAt(0).toLowerCase() + name.slice(1) : name;
  return /^(\d|the |my |her |his |our )/i.test(name) ? words : `the ${words}`;
}

/** The name of a plan's place, as short as it was given. */
const placeOf = ({ location, title }: Activity) => {
  const said = location?.split(",")[0].trim();
  return said && !/^\d/.test(said) ? said : title;
};

const ASKS: Record<Question["step"], { title: string; words: string }> = {
  "check-in": { title: "Checked in?", words: "Checked in" },
  "check-out": { title: "Checked out?", words: "Checked out" },
  here: { title: "Are you there?", words: "You’re there" },
};

const nameOf = (plan: Activity) =>
  plan.category === "lodging" ? leftBehind(plan) : plan.title;

/** What the phone found out by itself, as in "Checked in: Pine Lodge". */
export const foundWords = ({ step, plan }: Question) =>
  `${ASKS[step].words}: ${nameOf(plan)}`;

const cardOfLeaving = (day: string) => `leaving-${day}`;

/** "Checked in?" and the like, one at a time. See `questionAt`. */
function ask({ who, leavings, said, now, where }: NeedFacts): Need[] {
  const at = stampOf(now);
  const question = questionAt({
    plans: who.plans,
    leavings,
    said,
    now: at,
    where,
  });
  if (!question) return [];
  const { step, plan, day } = question;
  const { title, words } = ASKS[step];
  const line = {
    // What the desk asks for.
    "check-in": plan.confirmation && `code ${plan.confirmation}`,
    "check-out": plan.end_time && `out by ${formatTime(plan.end_time)}`,
    here:
      plan.category === "travel"
        ? plan.end_time && `due ${formatTime(plan.end_time)}`
        : plan.start_time && formatTime(plan.start_time),
  }[step];
  return [
    {
      id: idOf(question),
      first: true,
      // Behind what is as pressing, such as when to leave.
      at: stampAt(day, "23:59"),
      title,
      line: [nameOf(plan), line].filter(Boolean).join(", "),
      picture: { of: "plan", plan },
      button: "Yes",
      act: { does: "say", plan: plan.id, step, day, words },
      once: "Not yet",
      insteadOf: step === "check-out" ? cardOfLeaving(day) : undefined,
    },
  ];
}

/** The note they kept for a stay, with the Wi-Fi or the room, once they are in. */
function stayNote({ who, said, now }: NeedFacts): Need[] {
  const stay = who.plans.find(
    ({ id, day, notes }) =>
      day === now.today &&
      notes?.trim() &&
      said.some(
        ({ step, plan_id, leave_on }) =>
          step === "check-in" && plan_id === id && leave_on === day,
      ),
  );
  if (!stay) return [];
  return [
    {
      id: `note-${stay.id}`,
      first: true,
      at: stampAt(now.today, "23:59"),
      title: `Your note for ${leftBehind(stay)}`,
      line: stay.notes?.trim().replace(/\s*\n\s*/g, ", ") ?? null,
      picture: { of: "plan", plan: stay },
      button: "Open",
      act: { does: "open", plan: stay.id },
      once: "Got it",
    },
  ];
}

/**
 * Once, after the first of those they answered: the phone can do this by
 * itself. Whichever button it is, it never comes back.
 */
const offer = ({ canLocate, said, now }: NeedFacts): Need[] =>
  canLocate &&
  said.some(
    ({ step, leave_on }) =>
      leave_on === now.today && step !== null && step in ASKS,
  )
    ? [
        {
          id: "locate",
          first: true,
          at: stampAt(now.today, "23:59"),
          title: "Mark arrivals by itself?",
          line: "Your location stays on this phone",
          picture: { of: "thing", thing: "signpost" },
          button: "Turn on",
          act: { does: "locate" },
          once: "No thanks",
        },
      ]
    : [];

const isAhead = ({ plan }: Stop) =>
  plan.status !== "idea" && plan.status !== "skipped" && plan.status !== "done";

/** Which plans are still to come, soonest first. */
const stopsAhead = ({ who, now }: NeedFacts) =>
  who.days
    .filter(({ day }) => day >= now.today)
    .flatMap(({ stops }) => stops)
    .filter((stop) => isAhead(stop) && !isOver(stop, who.plans, now));

const stampOfStop = ({ day, time }: Stop) => stampAt(day, time ?? "23:59");

/** "Where are you going?", for as long as the trip has no place at all. */
const place = ({ hasPlace, now }: NeedFacts): Need[] =>
  hasPlace
    ? []
    : [
        {
          id: "place",
          first: true,
          at: stampAt(now.today, "00:00"),
          title: "Where are you going?",
          line: null,
          picture: { of: "thing", thing: "signpost" },
          button: "Save",
          act: { does: "place" },
        },
      ];

/** The check before leaving a place, and what goes in the evening before. */
function leaving(facts: NeedFacts): Need[] {
  const { leavings, leavingHref, now, said, who } = facts;
  const known = leavingAt(leavings, stampOf(now));
  const found = leavings.find(({ day }) => day === known?.leaving.day);
  if (!known || !found || found.done) return [];
  const { day, by, from, kind, tonight, last } = found;
  const act = { does: "go", href: leavingHref(day) } as const;
  const picture = { of: "thing", thing: "suitcase" } as const;
  const ride = who.plans.find(({ id }) => id === found.ride?.id);
  // When the train goes is too late to walk out of the door.
  const departs =
    by &&
    ride &&
    isDeparture(found, ride) &&
    `${capital(rideWord(ride))} leaves at ${formatTime(by)}`;
  if (known.when === "evening") {
    const words = [
      departs,
      tonight > 0 && `${tonight} to pack tonight`,
      last > 0 && `${last} ${last === 1 ? "goes" : "go"} in last`,
    ].filter(Boolean);
    return [
      {
        id: `leaving-eve-${day}`,
        first: false,
        at: stampAt(day, by ?? "00:00"),
        title:
          by && !departs
            ? `You leave tomorrow at ${formatTime(by)}`
            : "You leave tomorrow",
        line: words.join(", ") || "A look around before bed",
        picture,
        button: "Get ready",
        act,
      },
    ];
  }
  const at = stampAt(day, by ?? "12:00");
  const isOut = said.some(
    (one) => one.step === "check-out" && one.leave_on === day,
  );
  // Nobody looks under the bed from the train.
  if (isOut && isFarFromRoom(facts, day)) return [];
  // With no time to be out, "Checked out?" was the last word on it.
  const asked = questionsOn(day, { ...facts, plans: facts.who.plans }).find(
    ({ step }) => step === "check-out",
  );
  if (!by && asked && stampOf(now) >= asked.until) return [];
  if (departs && stampOf(now) >= at) return [];
  const outBy =
    departs ||
    (by && `${kind === "start" ? "Leave" : "Out"} by ${formatTime(by)}`);
  return [
    {
      id: cardOfLeaving(day),
      first: by !== null && minutesTo(stampOf(now), at) <= OUT_FIRST,
      at,
      title: isOut
        ? "Nothing left behind?"
        : from
          ? `Leaving ${from}`
          : "Time to pack up",
      line: isOut ? from : outBy,
      picture,
      button: "Last look",
      act,
    },
  ];
}

function isFarFromRoom({ here, who, townOn }: NeedFacts, day: string) {
  const pin = roomLeftOn(day, { plans: who.plans, townOn });
  return Boolean(here && pin && isAway(here, pin));
}

/** Farther off than the plan thought by this much, they have to go sooner. */
const FARTHER = 10;
/** With this much of the way still to go, they have not set off. */
const HAS_NOT_LEFT = 0.9;

/** What being where they are says about the way to the next plan. */
function wayFrom({ here, where, who, townOn }: NeedFacts) {
  const { next, on } = where;
  if (!here || !next?.timing) return null;
  const { plan, timing } = next;
  const to = pinOf(plan, townOn(plan.day));
  // On the road or on the train they are on their way, however far it still is.
  if (!to || here.moving) return null;
  if (on.some((one) => one.plan.category === "travel")) return null;
  if (isAt(here, to)) return { isThere: true, minutes: 0, isStill: false };
  const from = origins(who.plans).get(plan.id);
  const minutes = minutesLeft(here, to, timing, from ? pointOf(from) : null);
  if (minutes === null) return null;
  const isStill = minutes >= timing.travelMinutes * HAS_NOT_LEFT;
  return { isThere: false, minutes, isStill };
}

/** When to set off for the next plan, from two hours before it. */
function leave(facts: NeedFacts): Need[] {
  const { where, now, townOn, said, here } = facts;
  const { next, step, on } = where;
  if (!next?.leaveAt || next.isCheckOut) return [];
  const way = wayFrom(facts);
  if (way?.isThere) return [];
  if (step === "on-the-way") {
    // The clock can't tell whether they left, so the way there stays at hand.
    const isRiding = on.some(({ plan }) => plan.category === "travel");
    const hasLeft = here?.moving || (way && !way.isStill);
    if (isRiding || hasLeft) return [];
  }
  const { plan, timing } = next;
  // Early, and already there.
  if (said.some((one) => one.plan_id === plan.id && one.leave_on === plan.day))
    return [];
  const planned = timing?.travelMinutes ?? 0;
  const farther = way ? way.minutes - planned : 0;
  const isFarther = farther >= FARTHER;
  const leaveAt = isFarther ? addMinutes(next.leaveAt, -farther) : next.leaveAt;
  const left = minutesTo(stampOf(now), leaveAt);
  if (left > LEAVE_WITHIN) return [];
  const pressing = left <= LEAVE_FIRST;
  const minutes = isFarther && way ? way.minutes : planned;
  const journey = isTheJourney(plan);
  const to = journey
    ? (plan.arrives_at ?? plan.location)
    : mapQuery(plan, townOn(plan.day));
  const toPlace = `${formatDrive(minutes)} to ${placeOf(plan)}`;
  const words = () => {
    if (left < 0 && !way && minutes && !journey) {
      const there = addMinutes(stampOf(now), minutes).slice(11, 16);
      return {
        title: toPlace,
        line: `There at ${formatTime(there)} if you leave now`,
      };
    }
    const distance = isFarther
      ? `About ${formatDrive(minutes)} from here to ${placeOf(plan)}`
      : toPlace;
    return {
      title:
        way?.isStill && left <= 0
          ? "Time to go"
          : `Leave by ${formatTime(leaveAt.slice(11, 16))}`,
      line: journey || !minutes ? plan.title : distance,
    };
  };
  return [
    {
      // Set aside an hour before, it still comes back for the last half hour.
      id: `leave-${plan.id}${pressing ? "-now" : ""}`,
      first: pressing,
      // Packing for it comes before going there.
      at: next.at,
      ...words(),
      picture: { of: "thing", thing: "clock" },
      ...(to
        ? {
            button: "Directions",
            act: { does: "map", href: directionsLink(null, to, timing?.mode) },
          }
        : { button: "Open", act: { does: "open", plan: plan.id } }),
    },
  ];
}

/**
 * "When does the coach leave?", from the evening before until it gets in, for
 * as long as only its arrival is known. Nobody can be told when to go, so
 * this comes before all there is to pack.
 */
function whenItLeaves({ who, leavings, said, now }: NeedFacts): Need[] {
  const { leaving } = leavingAt(leavings, stampOf(now)) ?? {};
  const { ride, day } = leaving ?? {};
  const plan = who.plans.find(({ id }) => id === ride?.id);
  if (!plan || !ride?.arrives || !day || ride.leaveBy) return [];
  // On board, or there already.
  if (said.some((one) => one.plan_id === plan.id)) return [];
  const word = rideWord(plan);
  const runs = word !== plan.title && departsBy(plan) !== null;
  return [
    {
      id: `when-${plan.id}`,
      first: true,
      at: stampAt(day, "00:00"),
      title: runs ? `When does the ${word} leave?` : "When do you leave?",
      line: `${runs ? "It arrives" : "You arrive"} at ${formatTime(ride.arrives)}`,
      picture: { of: "plan", plan },
      button: "Add time",
      act: { does: "open", plan: plan.id, view: "when" },
    },
  ];
}

/** Rain, snow or ice on its way, while there is still time to dress for it. */
function weatherAhead({
  weather,
  now,
  trip,
  today,
  looks,
  who,
}: NeedFacts): Need[] {
  if (!weather?.likely || now.today < trip.start_date) return [];
  const worn = today?.heading?.outfit ? looks[today.heading.outfit] : undefined;
  return [
    {
      id: `weather-${now.today}-${weather.kind}`,
      first: false,
      at: stampOf(now),
      title: weather.text,
      line: weather.detail ?? (worn ? `Is ${worn.name} right for it?` : null),
      picture: { of: "weather", code: weather.code },
      button: "See outfit",
      act: { does: "go", href: worn?.href ?? who.links.outfits },
    },
  ];
}

/**
 * What the next look still misses. One look at a time, so a long trip never
 * reads as a mountain of things. On the trip only what can still be worn
 * counts, and only if the list was used at all.
 */
function pack(facts: NeedFacts): Need[] {
  const { trip, now, looks } = facts;
  if (trip.repacking_since) return [];
  if (daysBetween(now.today, trip.start_date) > PACK_WITHIN) return [];
  const onTrip = now.today >= trip.start_date;
  const used = Object.values(looks).some(({ bag }) =>
    bag.some(({ packed }) => packed),
  );
  if (onTrip && !used) return [];
  for (const stop of stopsAhead(facts)) {
    const missing = stop.outfit
      ? looks[stop.outfit]?.bag.filter(isToPack)
      : undefined;
    if (!missing?.length) continue;
    const minutes = stop.time ? minutesOf(stop.time) : undefined;
    const when = dayWords(stop.day, now.today, minutes);
    const what = whatFor(stop.plan);
    // "To drive up Friday" would read like one more thing to do.
    const line = what.startsWith("to ")
      ? `${stop.plan.title}, ${when}`
      : // "For dinner tonight", but "For dinner, May 14".
        `${capital(what)}${/\d/.test(when) ? "," : ""} ${when}`;
    return missing.map((piece) => ({
      id: `pack-${piece.id}`,
      first: false,
      at: stampOfStop(stop),
      title: `Pack ${theThing(piece.name)}`,
      line,
      picture: { of: "piece", piece },
      button: "Packed",
      act: { does: "pack", piece },
      follows: true,
    }));
  }
  return [];
}

/**
 * The first day with nothing chosen to wear, for whoever chooses looks at
 * all. A day with one look is left alone: she may well keep it on.
 */
function pickLook(facts: NeedFacts): Need[] {
  const { trip, now, who } = facts;
  if (daysBetween(now.today, trip.start_date) > LOOKS_WITHIN) return [];
  const bare = new Set(
    who.days
      .filter(({ stops }) => stops.every(({ outfit }) => !outfit))
      .map(({ day }) => day),
  );
  if (bare.size === who.days.length) return [];
  const stop = stopsAhead(facts).find(
    ({ day, checkOut, plan }) =>
      bare.has(day) &&
      !checkOut &&
      plan.category !== "lodging" &&
      !isTimeIn(plan),
  );
  if (!stop) return [];
  return [
    {
      id: `look-${stop.plan.id}`,
      first: false,
      at: stampOfStop(stop),
      title: `Pick an outfit ${whatFor(stop.plan)}`,
      line: [
        capital(dayWords(stop.day, now.today)),
        stop.time && formatTime(stop.time),
      ]
        .filter(Boolean)
        .join(", "),
      picture: { of: "plan", plan: stop.plan },
      button: "Choose",
      act: { does: "open", plan: stop.plan.id, view: "outfits" },
      follows: true,
    },
  ];
}

/** To-dos that are due, but on the trip none that were for before it. */
function toDo({ todos, now, trip, who }: NeedFacts): Need[] {
  const until = addDays(now.today, DUE_WITHIN);
  const onTrip = now.today >= trip.start_date;
  return todos.flatMap(({ id, title, done, due_date: due, person_id }) => {
    if (done || !due || due > until) return [];
    if (onTrip && due < trip.start_date) return [];
    if (person_id && who.id && person_id !== who.id) return [];
    const late = due < now.today;
    return {
      id: `todo-${id}`,
      first: false,
      at: stampAt(due, "12:00"),
      title,
      line: late
        ? `Was for ${dayWords(due, now.today)}`
        : due === now.today
          ? "Today"
          : `By ${dayWords(due, now.today)}`,
      picture: { of: "todo" as const, title },
      button: "Done",
      act: { does: "todo" as const, id },
    };
  });
}

/** What the trip itself still misses, for as long as it has not begun. */
const check = ({ checks, now, trip }: NeedFacts): Need[] =>
  checks === 0 || now.today >= trip.start_date
    ? []
    : [
        {
          id: "check",
          first: false,
          at: stampAt(trip.start_date, "12:00"),
          title: `${checks} ${checks === 1 ? "thing" : "things"} to check`,
          line: "Before you go",
          picture: { of: "thing", thing: "signpost" },
          button: checks === 1 ? "See it" : "See them",
          act: { does: "check" },
        },
      ];

/** Two for the same moment keep this order: pack for it, then go there. */
const KINDS = [
  place,
  whenItLeaves,
  leaving,
  ask,
  stayNote,
  offer,
  weatherAhead,
  pack,
  leave,
  pickLook,
  toDo,
  check,
];

/**
 * The ones that are about this very moment. What there is to pack, to choose
 * and to do has pages of its own, and can wait until she goes there.
 */
const RIGHT_NOW = [
  place,
  whenItLeaves,
  leaving,
  ask,
  stayNote,
  offer,
  weatherAhead,
  (facts: NeedFacts) => leave(facts).filter(({ first }) => first),
];

/**
 * Everything that needs her now, the soonest first. Nothing once the trip is
 * over: what was not done then no longer matters.
 */
export function needsOf(
  facts: NeedFacts,
  /** Only what cannot wait, for a phone, where one plan stands in front. */
  onlyNow = false,
): Need[] {
  if (facts.now.today > facts.trip.end_date) return [];
  return (onlyNow ? RIGHT_NOW : KINDS)
    .flatMap((kind) => kind(facts))
    .sort(
      (a, b) => Number(b.first) - Number(a.first) || a.at.localeCompare(b.at),
    );
}

/** What was set aside: on which day, in which order, and how far. */
export type Aside = Readonly<
  Record<string, { day: string; turn: number; gone: boolean }>
>;

/**
 * The pile as she left it. What was set aside today went to the back, or out
 * of sight if it was the only card. Tomorrow it starts over. A card that
 * another one stands in for only comes once that one is gone.
 */
export function pileOf(needs: Need[], aside: Aside, today: string): Need[] {
  const turnOf = ({ id }: Need) => {
    const one = aside[id];
    return one?.day === today ? one : null;
  };
  const left = needs.filter((need) => !turnOf(need)?.gone);
  const waits = new Set(left.map(({ insteadOf }) => insteadOf));
  return left
    .filter(({ id }) => !waits.has(id))
    .sort((a, b) => (turnOf(a)?.turn ?? 0) - (turnOf(b)?.turn ?? 0));
}

/** So many she has before her at once. */
const AT_ONCE = 3;

/**
 * The cards before her, and which ones they were when she began. They count
 * down to none before the next ones come up, or the number would rise for all
 * she does. Only what time brings, such as "Leave by", slips in front.
 */
export function roundOf(
  pile: Need[],
  begun: readonly string[],
  aside: Aside,
  today: string,
  /** Those she had when she did what is taken back now, if anything is. */
  undone: readonly string[] = [],
): { cards: Need[]; begun: readonly string[] } {
  const isOneOf =
    (ids: readonly string[]) =>
    ({ id }: Need) =>
      ids.includes(id) && aside[id]?.day !== today;
  // The next ones may have come up since. Those would shut out the card that
  // returns, so it is as it was before them.
  const round = pile.some(isOneOf(undone)) ? undone : begun;
  const isLeft = isOneOf(round);
  const last = pile.findLastIndex(isLeft);
  if (last >= 0) {
    const cards = pile
      .slice(0, last + 1)
      .filter((need) => isLeft(need) || !need.follows);
    return { cards: cards.slice(0, AT_ONCE), begun: round };
  }
  const cards = pile.slice(0, AT_ONCE);
  return { cards, begun: cards.map(({ id }) => id) };
}

/** Sets the top card aside. Yesterday's are forgotten on the way. */
export function setAside(
  aside: Aside,
  id: string,
  { today, gone }: { today: string; gone: boolean },
): Aside {
  const kept = Object.entries(aside).filter(([, { day }]) => day === today);
  const turn = Math.max(0, ...kept.map(([, one]) => one.turn)) + 1;
  return {
    ...Object.fromEntries(kept),
    [id]: { day: today, turn, gone },
  };
}
