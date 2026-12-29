import { isReturn } from "@/features/itinerary/kinds";
import { TRAVEL_MODES } from "@/features/travel/modes";
import { formatDrive, type PlanTiming } from "@/features/travel/timing";
import type { Activity } from "@/lib/database.types";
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

/** Cuts a long name at a word, so the start of a title is never squeezed. */
function shorten(text: string, room: number): string {
  if (text.length <= room) return text;
  const cut = text.slice(0, room - 1);
  const atWord = cut.slice(0, cut.lastIndexOf(" "));
  return `${(atWord || cut).replace(/[\s,.;:&-]+$/, "")}…`;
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

export function eveningTitle(plan: Plan, leaveBy: string): string {
  return upTo(`Tomorrow: leave by ${formatTime(leaveBy)}`, plan);
}

/** "25 min drive from Pine Lodge. Starts at 6:45 PM." */
export function journeyText(plan: Plan, timing: PlanTiming): string {
  const from = timing.from === "where you are" ? "" : ` from ${timing.from}`;
  const journey = `${formatDrive(timing.travelMinutes)} ${TRAVEL_MODES[timing.mode].by}${from}.`;
  if (!plan.start_time || isReturn(plan)) return journey;
  const verb =
    plan.category === "travel"
      ? "Leaves at"
      : plan.category === "lodging"
        ? "Check-in is at"
        : "Starts at";
  return `${journey} ${verb} ${formatTime(plan.start_time)}.`;
}
