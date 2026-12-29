import { isReturn } from "@/features/itinerary/kinds";
import type { Leaving } from "@/features/leaving/leavings";
import { journeyWords, type PlanTiming } from "@/features/travel/timing";
import type { Activity, Outfit } from "@/lib/database.types";
import { formatTime } from "@/lib/dates";

/** A phone shows about this much of a title, so the name gives way, not the time. */
const TITLE_LENGTH = 52;

type Plan = Pick<Activity, "title" | "category" | "start_time">;

const PLACE_WORDS = "at|in|to|the|up|down|around|through|along|with|over|out";
/** Plans written as something to do: "Check in at the lodge", "Drive to Stowe". */
const DOING = new RegExp(
  `^(check in|check out|check into|visit|see|meet|pick up|drop off|explore|try|watch|get|catch|buy|eat|go|head|(?:ski|walk|drive|hike|shop|ride|swim|skate|stroll|climb|sled|run)(?= (?:${PLACE_WORDS})\\b|$))\\b`,
  "i",
);
/** First words that are never a name, so they lose their capital mid sentence. */
const PLAIN =
  /^(dinner|lunch|breakfast|brunch|drinks|cocktails|coffee|dessert|snacks?|ice|skiing|ski|snowboarding|snowshoeing|skating|sledding|hiking|hike|walking|walk|swimming|shopping|train|flight|bus|ferry|shuttle|massage|spa|yoga|museum|movie|concert|show|party|photos?|sunrise|sunset|wine|beer|tour|appointment|check-in|check-out|hot|morning|afternoon|evening|the|a|an|our)\b/i;

/** One of a kind that day, so it reads "for the train", "for the ski lesson". */
const THE =
  /^(train|flight|bus|ferry|shuttle|massage|museum|movie|concert|show|party|tour|appointment|spa|(?:\w+ )?(?:lesson|class|tour|show|appointment))\b/i;
/** The start of "Back to the lodge" or "Heading back". */
const BACK = /^(?:back|return(?:ing)?|(?:head|go)(?:ing)? back)\b\s*/i;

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
  if (isReturn(plan)) return `to get back ${title.replace(BACK, "")}`.trim();
  if (DOING.test(title)) return `to ${lowerFirst(title)}`;
  if (THE.test(title)) {
    return `for the ${PLAIN.test(title) ? lowerFirst(title) : title}`;
  }
  return `for ${PLAIN.test(title) ? lowerFirst(title) : title}`;
}

const upTo = (start: string, plan: Plan) =>
  `${start} ${shorten(whatFor(plan), TITLE_LENGTH - start.length - 1)}`;

export function leaveTitle(plan: Plan, leaveBy: string): string {
  return upTo(`Leave by ${formatTime(leaveBy)}`, plan);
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
  if (!plan.start_time || isReturn(plan)) return journey;
  const verb =
    plan.category === "travel"
      ? "Leaves at"
      : plan.category === "lodging"
        ? "Check-in is at"
        : "Starts at";
  return `${verb} ${formatTime(plan.start_time)}. ${journey}`;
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
/** So many things by name, and the rest as a number. */
const NAMED = 2;
const NAME_LENGTH = 28;

/** What is known in the evening about the day after it. */
export type Tomorrow = {
  /** The first way out of the door that day. */
  first: { plan: Plan; timing: PlanTiming; leaveBy: string } | null;
  /** Set when they leave the place where their things are. */
  leaving: Pick<Leaving, "from" | "checkOut"> | null;
  /** The names of what can go in a bag tonight and hasn't yet. */
  toPack: string[];
};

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
  const outFirst = checkOut && (!first || checkOut <= first.leaveBy);
  const time = outFirst ? checkOut : first?.leaveBy;
  const alarm = time && time < EARLY && "Set your wake-up alarm in Clock.";
  const journey = first && journeyText(first.plan, first.timing);
  const leave = first && `${leaveTitle(first.plan, first.leaveBy)}.`;
  const out = checkOut && `Check out by ${formatTime(checkOut)}.`;
  const say = (title: string, ...body: (string | null | false | undefined)[]) =>
    ({ title, body: body.filter(Boolean).join(" ") }) as const;

  if (toPack.length > 0) {
    const things = `${toPack.length} ${toPack.length === 1 ? "thing" : "things"}`;
    const when = outFirst
      ? `Check out by ${formatTime(checkOut)}`
      : first
        ? `Leave by ${formatTime(first.leaveBy)}`
        : "You leave tomorrow";
    return say(
      `Pack tonight: ${things}. ${when}`,
      stillOut(toPack),
      alarm,
      leave,
      !outFirst && out,
      journey,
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
      journey,
    );
  }
  if (first) {
    return say(
      upTo(`Tomorrow: leave by ${formatTime(first.leaveBy)}`, first.plan),
      alarm,
      out,
      journey,
    );
  }
  return say(
    from
      ? `You leave ${shorten(from, TITLE_LENGTH - "You leave  tomorrow".length)} tomorrow`
      : "You leave tomorrow",
    "Take a last look around before bed.",
  );
}
