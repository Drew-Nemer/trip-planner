import { type ItineraryDay, stayName } from "@/features/itinerary/days";
import { goersByLooks } from "@/features/itinerary/goers";
import { goersByName } from "@/features/itinerary/goers-by-name";
import {
  isGettingReady,
  isMoment,
  isReturn,
  wantsOutfit,
} from "@/features/itinerary/kinds";
import { partOfDay } from "@/features/itinerary/loose-time";
import { overAt } from "@/features/itinerary/over";
import {
  DAY_MINUTES,
  isStay,
  slotOf,
  toMinutes,
} from "@/features/itinerary/slots";
import { nightsWithoutAStay } from "@/features/itinerary/trip-problems";
import { isOnlyStarted } from "@/features/outfits/looks";
import { placeInDay } from "@/features/outfits/place";
import { type OutfitView, shownPieces } from "@/features/outfits/queries";
import { BUILDINGS } from "@/features/pictures/building-files";
import { planBuilding } from "@/features/pictures/buildings";
import { OBJECTS } from "@/features/pictures/set";
import { RIDES } from "@/features/pictures/standing";
import { pickPicture, planPictures } from "@/features/pictures/subjects";
import { planObject } from "@/features/plan-panel/track";
import { wornAt } from "@/features/who-goes/who-goes";
import type { Activity, Person } from "@/lib/database.types";
import type { CalendarDay, CalendarPlan, PlanPicture } from "./calendar-plan";

/** A plan with no end time is drawn this long. */
const USUAL = 60;
/** A plan is never drawn as shorter than this. */
const LEAST = 15;

/** The building a plan goes to, the ride it is, or the thing itself. */
export function pictureOf(plan: Activity, isSnowy: boolean): PlanPicture {
  const subjects = planPictures(plan);
  if (plan.category === "travel") {
    const ride = pickPicture(subjects, RIDES);
    return { image: ride?.image ?? OBJECTS.travel, isRide: true };
  }
  const name = planBuilding(plan);
  // The plain house says "somewhere", which says less than the thing itself.
  if (!name || (name === "house" && !isStay(plan))) {
    return { image: planObject(plan), isRide: false };
  }
  const { day, snow, lights } = BUILDINGS[name];
  return { image: isSnowy ? snow : day, lights, isRide: false };
}

/** When a plan is over that day, in minutes. */
function endOf(plan: Activity, start: number): number {
  if (isStay(plan)) return Math.min(start + LEAST, DAY_MINUTES);
  if (!plan.end_time) return Math.min(start + USUAL, DAY_MINUTES);
  const end = toMinutes(plan.end_time);
  // An end before the start is after midnight.
  return end < start ? DAY_MINUTES : Math.max(end, start + LEAST);
}

/** "Sam: kayaks" is "Kayaks" beside Sam's face. */
function withoutNames(title: string): string {
  const rest = title.slice(title.indexOf(":") + 1).trim();
  return rest ? rest[0].toUpperCase() + rest.slice(1) : title;
}

/**
 * "Getting ready for dinner" is one thin line in a narrow column, and what it
 * is for stands right under it.
 */
const inOneLine = (plan: Activity, name: string) =>
  isMoment(plan) && isGettingReady(plan)
    ? name.replace(/(ready) for .*$/i, "$1")
    : name;

export type CalendarFacts = {
  itinerary: ItineraryDay[];
  activities: Activity[];
  outfits: OutfitView[];
  people: Person[];
  /** Whose looks are shown: one person's, or everyone's when left out. */
  who: string | undefined;
  /** False while looks are hidden. */
  withLooks: boolean;
  /** The nights of the trip that are still to come. */
  nights: string[];
  highOn: (day: string) => number | null;
  isSnowyOn: (day: string) => boolean;
};

/** The trip's days with everything the calendar draws on them. */
export function readCalendar({
  itinerary,
  activities,
  outfits,
  people,
  who,
  withLooks,
  nights,
  highOn,
  isSnowyOn,
}: CalendarFacts): CalendarDay[] {
  const byName = goersByName(people);
  const byLooks = goersByLooks(outfits);
  const isWorn = wornAt(people);
  const isDressed = (outfit: OutfitView) => shownPieces(outfit).length > 0;
  const shown = withLooks
    ? outfits.filter(({ person_id }) => !who || !person_id || person_id === who)
    : [];
  /** Whoever dresses for this trip at all: nobody else is missing a look. */
  const dressers = new Set(outfits.map(({ person_id }) => person_id));
  // A trip with nothing in it yet is not missing nine beds: it is new.
  const isNew = activities.every(({ status }) => status === "skipped");
  const bareNights = new Set(
    isNew ? [] : nightsWithoutAStay(nights, activities),
  );

  const read = (plan: Activity, changesFrom: Map<string, string>) => {
    const goers = plan.goers ?? byName(plan) ?? byLooks(plan);
    const picked = shown.filter(
      (outfit) =>
        outfit.plans.some(({ id }) => id === plan.id) && isWorn(plan, outfit),
    );
    // One with no clothes in it yet stands there only on its own.
    const dressed = picked.filter(isDressed);
    const worn = dressed.length > 0 ? dressed : picked.slice(0, 1);
    const changes = worn.filter(({ id, person_id }) => {
      const wearer = person_id ?? "";
      const isOther = changesFrom.get(wearer) !== id;
      changesFrom.set(wearer, id);
      return isOther;
    });
    // Nobody is asked for a look for a plan they are not going to.
    const isTheirs =
      !goers ||
      goers.some((id) =>
        who ? id === who : dressers.size === 0 || dressers.has(id),
      );
    const start = plan.start_time ? toMinutes(plan.start_time) : null;
    return {
      key: plan.id,
      id: plan.id,
      day: plan.day,
      title: isStay(plan) ? stayName(plan.title) : plan.title,
      short: inOneLine(
        plan,
        byName(plan) ? withoutNames(plan.title) : plan.title,
      ),
      status: plan.status,
      start,
      end: start === null ? null : endOf(plan, start),
      hasEnd: plan.end_time !== null && !isStay(plan),
      place: plan.place_at ?? null,
      part: partOfDay(plan),
      isMoment: isMoment(plan) && !isStay(plan),
      isStay: isStay(plan),
      picture: pictureOf(plan, isSnowyOn(plan.day)),
      goers: goers && [...goers],
      said: plan.goers,
      created_at: plan.created_at,
      worn: worn.map(({ id }) => id),
      changes: changes.map(({ id }) => id),
      isBare:
        withLooks &&
        plan.status !== "idea" &&
        isTheirs &&
        // One she made a look for wants it too, such as the coach ride.
        (wantsOutfit(plan) || picked.length > 0) &&
        dressed.length === 0,
      // A stay is two moments days apart, which its own form changes.
      moves: !isStay(plan) && plan.status !== "done",
      slot: slotOf(plan),
      overAt: overAt(plan, activities),
    } satisfies CalendarPlan;
  };

  return itinerary.map(({ day, activities: onDay, staying, checkingOut }) => {
    // Every day begins with her in what she wears first.
    const wearing = new Map<string, string>();
    // One that was called off is in the day list, where it can come back.
    const plans = onDay
      .filter(({ status }) => status !== "skipped")
      .map((plan) => read(plan, wearing));
    const outs = checkingOut
      .filter(({ status }) => status !== "idea" && status !== "skipped")
      .map((stay): CalendarPlan => {
        const at = stay.end_time ? toMinutes(stay.end_time) : null;
        return {
          ...read(stay, new Map()),
          key: `${stay.id}:out`,
          day,
          title: `Check out of ${stayName(stay.title)}`,
          short: "Check out",
          start: at,
          end: at,
          isMoment: true,
          worn: [],
          changes: [],
          isBare: false,
          moves: false,
        };
      });
    const stands = shown
      .filter(
        (outfit) =>
          outfit.day === day &&
          !outfit.plans.some(({ status }) => status !== "skipped") &&
          !isOnlyStarted(outfit),
      )
      .map((outfit) => ({
        key: outfit.id,
        day,
        at: placeInDay(outfit),
        name:
          outfit.own_name ?? (isDressed(outfit) ? outfit.name : "New outfit"),
      }));
    const stay = staying.findLast(
      ({ status }) => status !== "idea" && status !== "skipped",
    );
    const isStayMissing = bareNights.has(day);
    // At the same minute a check-out comes after what is planned, but before
    // the journey that starts with leaving.
    const away = new Set(
      onDay
        .filter(
          (plan) =>
            plan.category === "travel" &&
            (plan.goes_to === "home" || !isReturn(plan)),
        )
        .map(({ id }) => id),
    );
    const at = (plan: CalendarPlan) => plan.start ?? plan.place ?? 1e4;
    const inOrder = plans.toSorted((a, b) => at(a) - at(b));
    for (const out of outs) {
      const place = inOrder.findIndex(
        (plan) =>
          at(plan) > at(out) || (at(plan) === at(out) && away.has(plan.id)),
      );
      inOrder.splice(place === -1 ? inOrder.length : place, 0, out);
    }
    return {
      day,
      high: highOn(day),
      plans: inOrder,
      stands,
      tonight: stay ? read(stay, new Map()) : null,
      isStayMissing,
    };
  });
}
