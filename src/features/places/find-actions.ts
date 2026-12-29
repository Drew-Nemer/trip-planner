"use server";

import { z } from "zod";
import { mapQuery } from "@/features/itinerary/maps";
import { basesOn } from "@/features/travel/base";
import { kilometres, type Point } from "@/features/travel/distance";
import type { Match } from "@/features/travel/match";
import { getGround } from "@/features/travel/queries";
import { matches } from "@/features/travel/services";
import { day as isDay } from "@/lib/forms";
import { isShort, type LinkedPlace, mapLinkIn, readMapLink } from "./map-link";

/** Without a point when only its address is known. */
export type FoundPlace = Pick<Match, "name" | "address"> & {
  point: Point | null;
};

export type FoundPlaces = {
  /** Up to four places that fit. */
  matches: FoundPlace[];
  /** The first one is certain: a link said where it is. */
  isSure: boolean;
};

/** The map service asks for no more than one request a second. */
const pause = () => new Promise((resolve) => setTimeout(resolve, 1100));

/** The same place on two maps is hardly ever further apart than this. */
const SAME_KM = 0.3;

/**
 * Looks a typed address, a place's name or a pasted map link up on the map,
 * near where they are staying that day. Null when the map could not be
 * asked. Meant for when somebody is done typing, never for every letter.
 */
export async function findPlaces(
  spaceKey: string,
  tripId: string,
  onDay: string,
  typed: string,
): Promise<FoundPlaces | null> {
  const day = isDay.parse(onDay);
  const said = z.string().trim().min(1).max(2000).parse(typed);
  const { ground } = await getGround(spaceKey, tripId);
  try {
    const link = mapLinkIn(said);
    if (link) return await findLinked(await follow(link));
    const { start, end } = basesOn(ground, day);
    const near = end?.point ?? start?.point ?? undefined;
    const inTown = mapQuery(
      { title: said, location: said, category: "activity" },
      ground.townOn(day),
    );
    let found = await matches(inTown ?? said, near);
    if (found.length === 0 && inTown !== said) {
      // It may not be in the town they stay in after all.
      await pause();
      found = await matches(said, near);
    }
    return { matches: found, isSure: false };
  } catch (error) {
    console.error("Places could not be looked up", error);
    return null;
  }
}

async function findLinked(place: LinkedPlace | null): Promise<FoundPlaces> {
  if (!place) return { matches: [], isSure: false };
  const { words, point } = place;
  const pin = point && `${point.lat},${point.lon}`;
  const [name, ...rest] = words?.split(/,\s*/) ?? [];
  if (!words) {
    const [there] = await matches(pin ?? "");
    return { matches: there ? [there] : [], isSure: true };
  }
  if (rest.length > 0) {
    // The link has the whole address, so only its place on the map is asked.
    const at = point ?? (await pointOf(words, rest.join(", ")));
    return { matches: [{ name, address: words, point: at }], isSure: true };
  }
  const found = await matches(words, point ?? undefined);
  if (!point) return { matches: found, isSure: found.length === 1 };
  const near = found.find((one) => kilometres(one.point, point) < SAME_KM);
  if (near) return { matches: [near], isSure: true };
  // The map here doesn't know the name, but it knows the street.
  await pause();
  const [there] = await matches(`${pin}`);
  const address = there?.address ?? words;
  return { matches: [{ name, address, point }], isSure: true };
}

/** Finds an address, with the name of the place in front or without it. */
async function pointOf(words: string, address: string): Promise<Point | null> {
  const [found] = await matches(words);
  if (found) return found.point;
  await pause();
  return (await matches(address))[0]?.point ?? null;
}

/** Follows a short link to the long one, and never to anywhere else. */
async function follow(link: URL): Promise<LinkedPlace | null> {
  let url = link;
  for (let hop = 0; hop < 3 && isShort(url); hop++) {
    const { hostname, pathname, search } = url;
    const response = await fetch(`https://${hostname}${pathname}${search}`, {
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    const to = response.headers.get("location");
    if (!to || !URL.canParse(to, url)) return null;
    url = new URL(to, url);
  }
  return readMapLink(url);
}
