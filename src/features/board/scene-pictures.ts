import { SCENES } from "@/components/kit/day";
import {
  type PlanSubject,
  pickPicture,
  planPictures,
} from "@/features/pictures/subjects";

/** The small picture on a plan's card, by what the plan is about. */
const CARDS: Partial<Record<PlanSubject, string>> = {
  travel: SCENES.drive,
  plane: SCENES.plane,
  train: SCENES.train,
  bus: SCENES.bus,
  taxi: SCENES.taxi,
  ferry: SCENES.boat,
  bike: SCENES.bike,
  walk: SCENES.walk,
  gondola: SCENES.gondola,
  stay: SCENES.stay,
  hotel: SCENES.hotel,
  inn: SCENES.inn,
  cabin: SCENES.inn,
  meal: SCENES.lunch,
  breakfast: SCENES.breakfast,
  coffee: SCENES.coffee,
  patisserie: SCENES.patisserie,
  dinner: SCENES.dinner,
  restaurant: SCENES.restaurant,
  drinks: SCENES.drinks,
  cocktails: SCENES.cocktail,
  outing: SCENES.walk,
  skate: SCENES.skate,
  snow: SCENES.ski,
  spa: SCENES.spa,
  museum: SCENES.museum,
  show: SCENES.show,
  dance: SCENES.danceParty,
  nightclub: SCENES.nightClub,
  shopping: SCENES.shopping,
  outdoors: SCENES.outdoors,
  park: SCENES.park,
  water: SCENES.beach,
  fire: SCENES.fire,
  rest: SCENES.rest,
  wake: SCENES.bed,
  sleep: SCENES.bed,
  ready: SCENES.ready,
  suitcase: SCENES.packing,
  photo: SCENES.photo,
};

/** The ones with snow in them, for a trip that has none. */
const ON_GREEN: typeof CARDS = {
  ...CARDS,
  stay: SCENES.stayGreen,
  inn: SCENES.innGreen,
  cabin: SCENES.innGreen,
  skate: SCENES.skateGreen,
  photo: SCENES.photoGreen,
};

/**
 * The drawn picture for a plan's card. Left out for a plan that says nothing
 * about what it is: its icon stands in.
 */
export const sceneOf = (
  plan: Parameters<typeof planPictures>[0],
  hasSnow: boolean,
) => pickPicture(planPictures(plan), hasSnow ? CARDS : ON_GREEN) ?? undefined;

/** For the day a stay begins, and the morning it ends. */
export const CHECK_IN = SCENES.key;
export const CHECK_OUT = SCENES.packing;
