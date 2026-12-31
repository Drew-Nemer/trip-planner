"use server";

import { z } from "zod";
import type { PackBag } from "@/features/add-plan/use-pack-way";
import { getTripChecks } from "@/features/itinerary/check-queries";
import { listActivities } from "@/features/itinerary/queries";
import { getShownTimings } from "@/features/itinerary/shown-timings";
import { buildOutfitViews, getOutfitLinks } from "@/features/outfits/queries";
import { sortBags } from "@/features/packing/bags";
import { forLeg, type Leg, legOf, notComing } from "@/features/packing/leg";
import { listBags, listPackingItems } from "@/features/packing/queries";
import { EACH_PERSON } from "@/features/spaces/by-person";
import { getMe } from "@/features/spaces/me";
import { getSpace, listPeople } from "@/features/spaces/queries";
import { allStillOpen } from "@/features/still-open/open";
import { getGround } from "@/features/travel/queries";
import { wayBetween } from "@/features/travel/ways";
import { getTrip } from "@/features/trips/queries";
import { eachDay } from "@/lib/dates";
import { day, id } from "@/lib/forms";
import { withAnswers } from "./answers";
import { readByModel } from "./by-model";
import { isLetter, isSure, readTold } from "./by-rules";
import { type DoneDeed, doAll, Refused, undoAll } from "./carry-out";
import type { SentDeed } from "./deeds";
import type { Facts } from "./facts";
import type { Ways } from "./how-far";
import { withWhatIsLost } from "./left-out";
import { readOfOne } from "./of-one";
import { inPlainWords } from "./plain-words";
import { inTheirGroups } from "./sort-things";
import type { Told } from "./steps";
import { isInALook } from "./told-looks";
import { inHerWords } from "./turned";
import { workOut } from "./work-out";

const told = z.string().trim().min(1).max(4000);
const where = z.object({
  /** The day in view. */
  near: day,
  /** The clock of the phone it was said into. */
  now: z.object({ today: day, minutes: z.number().int().min(0).max(1440) }),
  /** Whoever is being packed for. */
  who: z.union([id, z.literal(EACH_PERSON)]).nullable(),
  /** The plan she picked first, which the words are about. */
  about: id.optional(),
});

export type Hearing = Told & {
  /** Whether they are packing for the way there or for going home. */
  leg: Leg;
};

/** What was said, held against the trip. Nothing is saved yet. */
export async function hear(
  spaceKey: string,
  tripId: string,
  text: string,
  from: z.input<typeof where>,
): Promise<Hearing> {
  const { near, now, who, about } = where.parse(from);
  const [trip, plans, items, links, people, bags, space, me] =
    await Promise.all([
      getTrip(spaceKey, id.parse(tripId)),
      listActivities(spaceKey, tripId),
      listPackingItems(spaceKey, tripId),
      getOutfitLinks(spaceKey, tripId),
      listPeople(spaceKey),
      listBags(spaceKey, tripId),
      getSpace(spaceKey),
      getMe(spaceKey),
    ]);
  const leg = legOf(trip);
  const days = eachDay(trip.start_date, trip.end_date);
  const around = { days, near, today: now.today };
  const facts: Facts = {
    trip,
    now,
    around,
    plans,
    about: plans.find((plan) => plan.id === about),
    things: forLeg(items, leg),
    gone: notComing(items, leg),
    looks: buildOutfitViews(links, items, plans),
    people,
    bags: sortBags(bags.onTrip, people).map(
      ({ id, name, kind, person_id, inside }): PackBag => ({
        id,
        name,
        kind,
        person_id,
        inside,
      }),
    ),
    who,
    me: me?.id ?? null,
    home: space.home ?? null,
    isUnderWay: days.includes(now.today) || leg === "home",
  };
  const spoken = told.parse(text);
  const { plain: words, turns } = inPlainWords(spoken, isInALook(facts));
  const ways: Ways = {
    times: () => getShownTimings(spaceKey, tripId),
    toBook: async () => {
      const { findings } = await getTripChecks(spaceKey, tripId);
      const open = allStillOpen(findings, plans);
      return plans.filter(({ id }) => open[id]?.about === "booking");
    },
    between: async (from, to) => {
      const { ground, known } = await getGround(spaceKey, tripId);
      return wayBetween(from, to, ground, known);
    },
  };
  // A question alone is answered from the trip, and goes no further.
  const ofIt = readOfOne(words, facts);
  const isKnown = Boolean(ofIt) || isSure(words, around);
  // A copied letter has other people's words in it, and stays here.
  const isKept = isLetter(spoken);
  const meant =
    ofIt ?? (isKnown || isKept ? null : await readByModel(words, facts));
  // What the model leaves out it leaves out for a reason: the rules would make
  // a plan of it. They read only when it gave no answer.
  const { heard: rows, rest } = workOut(
    meant ?? withWhatIsLost(readTold(words, around)),
    facts,
  );
  const all = {
    heard: inHerWords(rows, turns),
    rest: inHerWords(rest, turns),
  };
  const [answered, heard] = await Promise.all([
    withAnswers(all, facts, ways),
    // Where the model just gave no answer, nobody waits for it once more.
    !isKept && (meant || isKnown) ? inTheirGroups(all.heard) : all.heard,
  ]);
  return { ...answered, heard, leg };
}

/** More than anybody says in one go: `told` is not that long. */
const MOST = 300;

export type CarriedOut =
  | { ok: true; done: DoneDeed[]; toTick: string[] }
  /** Nothing was kept, and why. */
  | { ok: false; error: string };

/** Saves all she said yes to. What comes back takes it back again. */
export async function carryOut(
  spaceKey: string,
  tripId: string,
  deeds: SentDeed[],
): Promise<CarriedOut> {
  const on = { spaceKey, tripId: id.parse(tripId) };
  try {
    return { ok: true, ...(await doAll(on, deeds.slice(0, MOST))) };
  } catch (error) {
    if (error instanceof Refused) return { ok: false, error: error.message };
    throw error;
  }
}

/** Undo for `carryOut`: all of it, the last first. */
export async function takeAllBack(
  spaceKey: string,
  tripId: string,
  done: DoneDeed[],
) {
  return undoAll({ spaceKey, tripId: id.parse(tripId) }, done.slice(0, MOST));
}
