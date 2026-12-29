import { townIn } from "@/features/day-list/town";
import { layOutRoute } from "@/features/stops/route";
import type { Activity, Stop, Trip } from "@/lib/database.types";
import { eachDay } from "@/lib/dates";
import { isCity } from "./city-kinds";
import { readScene } from "./scene-names";
import { cityScenery, readScenery, type Scene, sceneryFor } from "./scenery";
import { snowAt } from "./season";

/** One part of a trip and the scenery it lies in. */
export type Land = {
  /** The stop it is. A trip without stops is one land without one. */
  stop: string | null;
  name: string | null;
  from: string;
  to: string;
  scene: Scene;
  /** Someone picked it by hand. Then every plan there is in it too. */
  picked: boolean;
  /** What suits the place and its plans, closest first. */
  suits: Scene[];
  /** The places and plans that say so, as they are written. */
  because: string[];
};

type Told = Pick<Activity, "title" | "location" | "status" | "category"> & {
  day?: string;
};

/**
 * Which scenery a trip is in, place by place. The one rule for every screen,
 * so that a day never lies in the mountains here and in a city there: what
 * someone picked, else what the place is known for and its plans speak of,
 * else what the whole trip is like.
 */
export function landsOf({
  trip,
  stops,
  plans,
}: {
  trip: Pick<Trip, "name" | "start_date" | "end_date" | "scenery">;
  stops: Stop[];
  plans: Told[];
}): Land[] {
  // The road there says nothing about the place.
  const told = plans.filter(({ category }) => category !== "travel");
  const legs = layOutRoute(stops, eachDay(trip.start_date, trip.end_date));
  const land = (
    { scenes, because }: ReturnType<typeof readScenery>,
    { from, to, stop }: { from: string; to: string; stop?: Stop },
  ): Land => {
    const picked = readScene(stop?.scenery) ?? readScene(trip.scenery);
    return {
      stop: stop?.id ?? null,
      name: stop?.place ?? null,
      from,
      to,
      scene: picked ?? scenes[0],
      picked: picked !== null,
      suits: scenes,
      because,
    };
  };
  if (legs.length < 2) {
    const { start_date: from, end_date: to, name } = trip;
    const [stop] = legs.map((leg) => leg.stop);
    const places = stop ? [name, stop.place] : [name];
    // With no stops named, the addresses that say their town will do.
    const towns = stop ? [] : told.flatMap((one) => townIn(one.location) ?? []);
    const whole = readScenery({
      places,
      plans: told,
      snow: snowAt([...places, ...towns], { from, to }),
    });
    return [land(whole, { from, to, stop })];
  }
  return legs.map((leg) => {
    const { place } = leg.stop;
    const on = ({ day }: Told) => !!day && leg.from <= day && day <= leg.to;
    const here = told.filter(on);
    const snow = snowAt([place], leg);
    if (isCity(place)) return land(cityScenery(place, here, snow), leg);
    const own = readScenery({ places: [place], plans: here, snow });
    if (own.because.length > 0) return land(own, leg);
    // A place that says nothing: the way there may, or the trip's own name.
    const way = readScenery({ places: [], plans: plans.filter(on), snow });
    return land(
      way.because.length > 0
        ? way
        : readScenery({ places: [trip.name], plans: [], snow }),
      leg,
    );
  });
}

/** The land a day is in. Without a day, the one the trip starts in. */
export const landOn = <Part extends Pick<Land, "to">>(
  lands: Part[],
  day: string | null,
): Part => lands.find(({ to }) => !day || day <= to) ?? lands[lands.length - 1];

/** One picture for the whole trip: the land they are in longest. */
export function sceneOfWhole(lands: Land[]): Scene {
  const days = ({ from, to }: Land) => eachDay(from, to).length;
  return lands.reduce((most, land) => (days(land) > days(most) ? land : most))
    .scene;
}

/**
 * The scenery of one plan's place. The plan's own words come first: a beach
 * on a city trip is a beach. One that names no land, such as a dinner, is in
 * the scenery of wherever the trip is that day, and so is every plan once
 * that scenery was picked by hand.
 */
export function sceneOfPlan(
  plan: Pick<Activity, "title" | "location" | "status"> | null,
  land: Pick<Land, "scene" | "picked" | "suits" | "name" | "from" | "to">,
): Scene {
  const { scene, picked, suits, name } = land;
  if (!plan || picked) return scene;
  const own = sceneryFor({
    places: [],
    plans: [plan],
    snow: scene.startsWith("snowy-") ? "lies" : snowAt([name ?? ""], land),
  });
  if (own[0] === "countryside") return scene;
  // The town the trip is in says better which kind of city it is.
  return own.includes("city") && suits.includes("city") ? scene : own[0];
}
