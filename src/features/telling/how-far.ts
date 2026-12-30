/**
 * "How far is the rink from the lodge?" Said as it stands on the plans: how
 * many miles, and how long that takes. Without a place on the map there is no
 * number, only what is missing.
 */
import { stayName } from "@/features/itinerary/days";
import { overAt, stayAt, staysIn } from "@/features/travel/base";
import { type PlanTiming, wayWords } from "@/features/travel/timing";
import type { Way } from "@/features/travel/ways";
import type { Activity } from "@/lib/database.types";
import { formatShortDay } from "@/lib/dates";
import { inLines, isStay, plansIn } from "./answering";
import type { Facts } from "./facts";
import type { Ask } from "./questions";

/** What takes more to know than the plans. Only looked up when it is asked. */
export type Ways = {
  /** What the checks of the trip say is not booked yet, soonest first. */
  toBook: () => Promise<Activity[]>;
  /** When to leave for each plan, and from where. */
  times: () => Promise<Map<string, PlanTiming>>;
  /** From one plan to the other, or null when nobody can say. */
  between: (
    from: Activity,
    to: Activity,
  ) => Promise<Pick<Way, "mode" | "minutes" | "guess" | "far"> | null>;
};

const HOME = /^(?:(?:the|our|my) )?(?:home|house)$/i;
/** Where she is standing is not known: the plan before is as good as it gets. */
const HERE = /^(?:here|there|where (?:i am|we are|we're))$/i;

const nameOf = (plan: Activity) =>
  isStay(plan) ? stayName(plan.title) : plan.title;
const isOnMap = ({ lat, lon }: Activity) => lat !== null && lon !== null;

/** Why there is no number, and what would give one. */
const noPlace = (name: string, { location }: Activity) =>
  location
    ? `${name} isn’t on the map yet. Its full address would help.`
    : `${name} has no place yet. Add its address to see how far it is.`;

/**
 * A train stands on the map where it leaves, so it says nothing of how far
 * the town is that it goes to.
 */
function isWhereItGoes(what: string, plan: Activity, facts: Facts): boolean {
  if (plan.category !== "travel") return false;
  const leaves = { ...plan, title: plan.title.replace(/\bto .+$/i, "") };
  return typeof plansIn(what, { ...facts, plans: [leaves] }) === "string";
}

/** The one of these they come from: there on that day, or the first. */
const startOf = (to: Activity, from: Activity[]) =>
  from.find(
    ({ day, end_day }) => day <= to.day && to.day <= (end_day ?? day),
  ) ?? from[0];

export async function howFar(
  { to: what, from: start }: Extract<Ask, { ask: "far" }>,
  facts: Facts,
  { times, between }: Ways,
): Promise<string> {
  const found = plansIn(what, facts);
  if (typeof found === "string") return found;
  const wanted = found.filter((plan) => !isWhereItGoes(what, plan, facts));
  if (wanted.length === 0) return `How far it is to ${what} isn’t known yet.`;

  const isFromHome = start !== undefined && HOME.test(start);
  const named =
    start && !isFromHome && !HERE.test(start) ? plansIn(start, facts) : null;
  if (typeof named === "string") return named;
  const timings = named ? null : await times();

  const say = async (to: Activity): Promise<string> => {
    const twice = wanted.filter((plan) => nameOf(plan) === nameOf(to));
    const name =
      twice.length > 1
        ? `${nameOf(to)}, ${formatShortDay(to.day)}`
        : nameOf(to);
    if (!isOnMap(to)) return noPlace(name, to);

    const timing = timings?.get(to.id);
    if (timing && (!isFromHome || timing.fromId === "home")) {
      const words = wayWords({ ...timing, minutes: timing.travelMinutes });
      if (words) {
        return `${name}: ${words}${timing.fromId ? ` from ${timing.from}` : ""}.`;
      }
    }
    const from = named
      ? startOf(
          to,
          named.filter(({ id }) => id !== to.id),
        )
      : isFromHome
        ? undefined
        : stayAt(staysIn(facts.plans), to.day, overAt(to));
    if (!from || from.id === to.id) {
      const where = isFromHome ? " from home" : "";
      return `How far it is to ${name}${where} isn’t known yet.`;
    }
    if (!isOnMap(from)) return noPlace(nameOf(from), from);
    const way = await between(from, to);
    const words = way && wayWords(way);
    if (words) return `${name}: ${words} from ${nameOf(from)}.`;
    const isSame = from.lat === to.lat && from.lon === to.lon;
    return isSame
      ? `${name} is at the same place as ${nameOf(from)}.`
      : `How far it is to ${name} from ${nameOf(from)} isn’t known yet.`;
  };
  const said = await Promise.all(wanted.map(say));
  return inLines([...new Set(said)], (line) => line);
}
