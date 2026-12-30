import "server-only";
import { guessActivityCategory } from "@/features/itinerary/quick-add";
import { OBJECTS } from "@/features/pictures/set";
import {
  type PlanSubject,
  pickPicture,
  planPictures,
} from "@/features/pictures/subjects";
import type { Activity, Outfit } from "@/lib/database.types";
import { formatWeekday } from "@/lib/dates";
import { partOf, placeInDay } from "../place";
import { tripForecast } from "../trip-forecast";
import { lookFor } from "../wardrobe/shelves";
import { airFor } from "../weather-note";
import { moodOf, type Occasion } from "./for-plan";

/** How a plan is said after "For". A plan of another kind goes by its name. */
const SAID: Partial<Record<PlanSubject, string>> = {
  breakfast: "breakfast",
  coffee: "coffee",
  lunch: "lunch",
  dinner: "dinner",
  drinks: "drinks",
  plane: "the flight",
  train: "the train",
  bus: "the bus",
  shuttle: "the shuttle",
  car: "the drive",
  ski: "skiing",
  snowboard: "snowboarding",
  skate: "skating",
  sled: "sledding",
  spa: "the spa",
  museum: "the museum",
  shopping: "shopping",
  hike: "the hike",
  beach: "the beach",
  swim: "swimming",
  sleep: "the night",
};

/**
 * What this look is for: its plan, or else what its name says, such as
 * "Dinner in town", or else its day. Null when it has none of them.
 */
export function occasionOf({
  spaceKey,
  tripId,
  outfit,
  plans,
  activities,
}: {
  spaceKey: string;
  tripId: string;
  outfit: Pick<Outfit, "day" | "time_of_day" | "day_place"> & {
    own_name: string | null;
  };
  /** The plans it is worn for, first one first. */
  plans: Activity[];
  /** Every plan of the trip, for where it is on each day. */
  activities: Activity[];
}): Occasion | null {
  const plan = lookFor({ plans, own_name: outfit.own_name }) ?? plans[0];
  const title = plan?.title ?? outfit.own_name ?? "";
  const read = planPictures(
    plan ?? { title, category: guessActivityCategory(title) },
  );
  const said =
    read[0] === "sleep" && partOf(placeInDay(outfit, plan)) === "afternoon"
      ? "a nap"
      : SAID[read[0]];
  const name =
    said ?? plan?.title ?? (outfit.day ? formatWeekday(outfit.day) : null);
  if (!name) return null;
  // A name that says nothing in particular has no picture of its own.
  const subjects = plan || said ? read : [];
  return {
    name,
    picture: pickPicture(subjects, OBJECTS) ?? undefined,
    mood: moodOf(subjects),
    air: tripForecast(spaceKey, tripId, activities).then(
      (forecast) =>
        forecast && airFor(forecast, outfit, plan ? [plan, ...plans] : plans),
      () => null,
    ),
  };
}
