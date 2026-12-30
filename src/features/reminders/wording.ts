import { stayName } from "@/features/itinerary/days";
import { isReturn } from "@/features/itinerary/kinds";
import type { Leaving } from "@/features/leaving/leavings";
import { arrivesAt, hourOf } from "@/features/travel/arrival";
import { journeyWords, type PlanTiming } from "@/features/travel/timing";
import type { Activity, Outfit } from "@/lib/database.types";
import { formatTime } from "@/lib/dates";

/** A phone shows about this much of a title, so the name gives way, not the time. */
const TITLE_LENGTH = 52;

type Plan = Pick<Activity, "title" | "category" | "start_time" | "end_time">;
/** A drive or a walk that is a plan of its own. */
type Journey = Pick<Activity, "travel_minutes" | "location"> & Plan;

const PLACE_WORDS =
  "at|in|to|the|up|down|around|through|along|with|over|out|home|back";
/** Plans written as something to do: "Check in at the lodge", "Drive to Stowe". */
const DOING = new RegExp(
  `^(check in|check out|check into|arrive|wake up|visit|see|meet|pick up|drop off|explore|try|watch|get|catch|buy|eat|go|head|(?:ski|walk|drive|hike|shop|ride|swim|skate|stroll|climb|sled|run)(?= (?:${PLACE_WORDS})\\b|$))\\b`,
  "i",
);
/** First words that are never a name, so they lose their capital mid sentence. */
const PLAIN =
  /^(dinner|lunch|breakfast|brunch|drinks|cocktails|coffee|dessert|snacks?|ice|skiing|ski|snowboarding|snowshoeing|skating|sledding|hiking|hike|walking|walk|swimming|shopping|train|flight|bus|ferry|shuttle|coach(?=$| (?:to|from|ride|arriv\w*|leav\w*)\b)|massage|spa|yoga|museum|movie|concert|show|party|photos?|sunrise|sunset|wine|beer|tour|appointment|check-in|check-out|hot|morning|afternoon|evening|the|a|an|our)\b/i;

/** One of a kind that day, so it reads "for the train", "for the ski lesson". */
const THE =
  /^(massage|museum|movie|concert|party|spa|(?:\w+ )?(?:train|flight|bus|ferry|shuttle|coach(?=$| (?:to|from|ride)\b)|lesson|class|tour|show|appointment))\b/i;
/** The start of "Back to the lodge" or "Heading back". */
const BACK = /^(?:back|return(?:ing)?|(?:head|go)(?:ing)? back)\b\s*/i;

/** "Coach arrives in Dorset": the coach, and where it goes. */
const COMES_IN =
  /^(?:the\s+)?(.+?),?\s+arriv(?:es?|ing|al)\b(?:\s+(?:in|at)\b)?\s*(.*)$/i;

const lowerFirst = (text: string) => text[0].toLowerCase() + text.slice(1);

/** What a name that was cut can't end with: "the train to". */
const DANGLING =
  /(?:[\s,.;:&-]+|\s(?:the|a|an|of|in|at|on|to|for|with|and|by|from))+$/i;

/** Cuts a long name at a word, so the start of a title is never squeezed. */
function shorten(text: string, room: number): string {
  if (text.length <= room) return text;
  const cut = text.slice(0, room - 1);
  const atWord = cut.slice(0, cut.lastIndexOf(" "));
  return `${(atWord || cut).replace(DANGLING, "")}…`;
}

/** How a plan reads after "Leave by 6:15 PM": "for dinner at Harrison's". */
export function whatFor(plan: Pick<Plan, "title" | "category">): string {
  const title = plan.title.trim();
  if (isReturn(plan) && BACK.test(title)) {
    return `to get back ${title.replace(BACK, "")}`.trim();
  }
  if (DOING.test(title)) return `to ${lowerFirst(title)}`;
  const [, ride, there] =
    (plan.category === "travel" && COMES_IN.exec(title)) || [];
  if (ride) {
    const name = PLAIN.test(ride) ? lowerFirst(ride) : ride;
    return `for the ${name}${there && ` to ${there}`}`;
  }
  if (THE.test(title)) {
    return `for the ${PLAIN.test(title) ? lowerFirst(title) : title}`;
  }
  return `for ${PLAIN.test(title) ? lowerFirst(title) : title}`;
}

const upTo = (start: string, plan: Plan) =>
  `${start} ${shorten(whatFor(plan), TITLE_LENGTH - start.length - 1)}`;

/**
 * "Leave by 6:15 PM for dinner at Harrison's". A drive that is a plan of its
 * own sets off when it starts: "Leave at 9:30 AM to drive to the mountains".
 */
export function leaveTitle(plan: Plan, leaveBy: string, isJourney = false) {
  return upTo(`Leave ${isJourney ? "at" : "by"} ${formatTime(leaveBy)}`, plan);
}

/** "Get ready at 5:10 PM for dinner at Harrison's", or "Change at" later on. */
export function readyTitle(plan: Plan, readyBy: string, changing: boolean) {
  const what = changing ? "Change" : "Get ready";
  return upTo(`${what} at ${formatTime(readyBy)}`, plan);
}

const capital = (text: string) => text[0].toUpperCase() + text.slice(1);

/** "Starts at 6:45 PM. 25 min drive from Pine Lodge + 10 min to spare." */
export function journeyText(plan: Plan, timing: PlanTiming): string {
  const from = timing.from === "where you are" ? undefined : timing.from;
  const journey = `${capital(journeyWords(timing, from))}.`;
  if (isReturn(plan)) return journey;
  const arrives = arrivesAt(plan);
  if (arrives) return `Arrives at ${formatTime(arrives)}. ${journey}`;
  if (!plan.start_time) return journey;
  const verb =
    plan.category === "travel"
      ? "Leaves at"
      : plan.category === "lodging"
        ? "Check-in is at"
        : "Starts at";
  return `${verb} ${formatTime(plan.start_time)}. ${journey}`;
}

/** When a drive is over, or null when nobody has said how long it takes. */
export function arrivalOf(
  plan: Pick<Plan, "title" | "category" | "start_time" | "end_time"> &
    Pick<Activity, "travel_minutes">,
): string | null {
  if (plan.end_time) return plan.end_time;
  const arrives = arrivesAt(plan);
  if (arrives) return arrives;
  if (!plan.start_time || !plan.travel_minutes) return null;
  const [hours, minutes] = plan.start_time.split(":").map(Number);
  const at = (hours * 60 + minutes + plan.travel_minutes) % (24 * 60);
  return [at / 60, at % 60]
    .map((part) => String(Math.floor(part)).padStart(2, "0"))
    .join(":");
}

/** What there is to say of a drive: when they are there, and where it goes. */
export function driveText(plan: Journey): string {
  const arrival = arrivalOf(plan);
  return [
    arrival && `You get there around ${formatTime(arrival)}.`,
    plan.location && `To ${plan.location}.`,
  ]
    .filter(Boolean)
    .join(" ");
}

/** What to put on, and when to be out of the door in it. */
export function readyText(
  look: Pick<Outfit, "own_name" | "look">,
  leaveBy: string,
): string {
  const called = look.own_name ?? look.look;
  const wear = called ? `Wear: ${called}. ` : "";
  return `${wear}Leave by ${formatTime(leaveBy)}.`;
}

/** Leaving before this, the evening is the time to set an alarm. */
const EARLY = "10:00";
/** The same for a start with an unknown way to it. */
const EARLY_START = "11:00";
/** So many things by name, and the rest as a number. */
const NAMED = 2;
const NAME_LENGTH = 28;

/** The first thing of a day. */
export type First = {
  plan: Journey & Partial<Pick<Activity, "goes_to">>;
  /** Null for a drive that is a plan of its own, or when nothing is known. */
  timing: PlanTiming | null;
  /** Null when nobody knows how long it takes to get there. */
  leaveBy: string | null;
};

/** What is known in the evening about the day after it. */
export type Tomorrow = {
  first: First | null;
  /** Set when they leave the place where their things are. */
  leaving: Pick<Leaving, "from" | "checkOut"> | null;
  /** The names of what can go in a bag tonight and hasn't yet. */
  toPack: string[];
};

/** "Tomorrow: ski lesson at 10 AM", for a plan with no time to leave by. */
function startTitle({ title, category, start_time }: Plan, hour: string) {
  const start = "Tomorrow: ";
  // "Coach to Dorset at 2:40 PM" would be when it leaves.
  const at = `${start_time ? " at" : ", arrives"} ${formatTime(hour)}`;
  const name =
    category === "lodging" ? `check in at ${stayName(title)}` : title.trim();
  const said = PLAIN.test(name) || DOING.test(name) ? lowerFirst(name) : name;
  return `${start}${shorten(said, TITLE_LENGTH - start.length - at.length)}${at}`;
}

/** What to find out tonight about a plan nobody knows the way to. */
function wayThere(plan: First["plan"]): string | null {
  if (arrivesAt(plan)) return "Check tonight when you have to set off.";
  // Breakfast at the hotel is where they wake up.
  if (plan.goes_to && plan.category !== "travel") return null;
  return "If it isn’t close by, check the way there tonight.";
}

function stillOut(names: string[]): string {
  const named = names.slice(0, NAMED).map((name) => shorten(name, NAME_LENGTH));
  const more = names.length - named.length;
  const all = more > 0 ? [...named, `${more} more`] : named;
  const last = all.pop();
  return `Still out: ${all.length > 0 ? `${all.join(", ")} and ` : ""}${last}.`;
}

/**
 * The one message of the evening before. What to do tonight comes first: pack
 * what is still out, or else know when to be gone in the morning.
 */
export function eveningWords({ first, leaving, toPack }: Tomorrow): {
  title: string;
  body: string;
} {
  const { from, checkOut } = leaving ?? {};
  const { plan, timing, leaveBy } = first ?? {};
  const isJourney = Boolean(leaveBy && !timing);
  const startsAt = plan ? hourOf(plan) : null;
  const firstTime = leaveBy ?? startsAt;
  const outFirst = checkOut && (!firstTime || checkOut <= firstTime);
  const time = outFirst ? checkOut : firstTime;
  const early = outFirst || leaveBy ? EARLY : EARLY_START;
  const alarm = time && time < early && "Set your wake-up alarm in Clock.";
  const starts = plan && startsAt && startTitle(plan, startsAt);
  const leave =
    plan && leaveBy
      ? sentence(leaveTitle(plan, leaveBy, isJourney))
      : starts && sentence(starts);
  const out = checkOut && `Check out by ${formatTime(checkOut)}.`;
  const say = (title: string, ...body: (string | null | false | undefined)[]) =>
    ({ title, body: body.filter(Boolean).join(" ") }) as const;

  if (toPack.length > 0) {
    const things = `${toPack.length} ${toPack.length === 1 ? "thing" : "things"}`;
    const when = outFirst
      ? `Check out by ${formatTime(checkOut)}`
      : leaveBy
        ? `Leave ${isJourney ? "at" : "by"} ${formatTime(leaveBy)}`
        : "You leave tomorrow";
    return say(
      `Pack tonight: ${things}. ${when}`,
      stillOut(toPack),
      alarm,
      leave,
      !outFirst && out,
    );
  }
  if (outFirst) {
    const by = ` by ${formatTime(checkOut)}`;
    const start = "Tomorrow: check out of ";
    const room = TITLE_LENGTH - start.length - by.length;
    return say(
      from ? `${start}${shorten(from, room)}${by}` : `Tomorrow: check out${by}`,
      alarm,
      leave,
    );
  }
  if (plan && leaveBy) {
    return say(
      upTo(
        `Tomorrow: leave ${isJourney ? "at" : "by"} ${formatTime(leaveBy)}`,
        plan,
      ),
      alarm,
      out,
      timing ? journeyText(plan, timing) : driveText(plan),
    );
  }
  if (starts) {
    return say(starts, alarm, out, wayThere(plan));
  }
  return say(
    from
      ? `You leave ${shorten(from, TITLE_LENGTH - "You leave  tomorrow".length)} tomorrow`
      : "You leave tomorrow",
    "Take a last look around before bed.",
  );
}

/** With a full stop, unless it was cut and ends in "…" already. */
const sentence = (words: string) => (/…$/.test(words) ? words : `${words}.`);
