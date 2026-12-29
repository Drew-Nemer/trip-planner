"use server";

import { z } from "zod";
import { stayPhrase } from "@/features/itinerary/days";
import { pointOf } from "@/features/travel/between";
import { kilometres, type Point } from "@/features/travel/distance";
import type { Match } from "@/features/travel/match";
import { getGround } from "@/features/travel/queries";
import { getSkyPlace } from "@/features/weather/forecast";
import { townFor } from "@/features/weather/town-for";
import { day } from "@/lib/forms";
import { byName, ofKind, roughly } from "./nearby";
import { addressOf } from "./picking";
import {
  awayWords,
  isNamed,
  type Placeless,
  placesOnTrip,
  placeWanted,
  type SuggestedPlace,
  stayFor,
} from "./suggest";

/** More than this is a list to read, not a place to tap. */
const SHOWN = 4;

const placeless = z.object({
  title: z.string().trim().min(1).max(200),
  category: z.enum([
    "travel",
    "lodging",
    "food",
    "activity",
    "photo",
    "downtime",
    "other",
  ]),
  day,
  at: z.number().int().min(0).max(1440).nullable(),
}) satisfies z.ZodType<Placeless>;

/** Where they are then: the stay, or the town while there is none. */
async function around(
  spaceKey: string,
  tripId: string,
  plan: Placeless,
): Promise<{ name: string; point: Point } | null> {
  const { ground } = await getGround(spaceKey, tripId);
  const stay = stayFor(ground.plans, plan);
  const at = stay && pointOf(stay);
  const atStay = at ? { name: stayPhrase(stay.title), point: at } : null;
  // The next hotel is in its own town, and not beside the last one.
  if (atStay && plan.category !== "lodging") return atStay;
  const said = ground.townOn(plan.day);
  // For a whole state: the town their stay names, before it has an address.
  const town =
    said && townFor(said, [...(stay ? [stay] : []), ...ground.plans]);
  const there = town && (await getSkyPlace(town));
  if (!there) return atStay;
  const { latitude: lat, longitude: lon } = there;
  return { name: town.split(",")[0].trim(), point: { lat, lon } };
}

/**
 * Up to four places a plan could be at, the likeliest first: what the trip
 * knows, then the map around where they stay. Null when the map could not be
 * asked and the trip knows none. Show them as suggestions: none is certain.
 */
export async function suggestPlaces(
  spaceKey: string,
  tripId: string,
  asked: Placeless,
): Promise<SuggestedPlace[] | null> {
  const plan = placeless.parse(asked);
  const wanted = placeWanted(plan);
  if (!wanted) return [];
  const { ground } = await getGround(spaceKey, tripId);
  const known = placesOnTrip(plan, ground.plans);
  try {
    const base = await around(spaceKey, tripId, plan);
    if (!base) return known;
    const near = roughly(base.point);
    const found =
      "name" in wanted
        ? (await byName(wanted.name, near)).filter(({ name }) =>
            isNamed(name, wanted.name),
          )
        : (await ofKind(wanted.kind.key, near)).sort(
            (a, b) =>
              kilometres(a.point, base.point) - kilometres(b.point, base.point),
          );
    const asSuggested = (match: Match): SuggestedPlace => {
      const location = addressOf(match);
      return {
        name: match.name,
        detail:
          "name" in wanted
            ? match.address
            : awayWords(kilometres(match.point, base.point), base.name),
        pick: {
          choice: { goes_to: null, location },
          says: location,
          point: match.point,
        },
      };
    };
    const names = new Set(known.map(({ name }) => name.toLowerCase()));
    const others = found.filter(({ name }) => {
      const isNew = !names.has(name.toLowerCase());
      names.add(name.toLowerCase());
      return isNew;
    });
    return [...known, ...others.map(asSuggested)].slice(0, SHOWN);
  } catch (error) {
    console.error("Places nearby could not be looked up", error);
    return known.length > 0 ? known : null;
  }
}
