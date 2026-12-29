import { apart, type GoersOf } from "@/features/itinerary/goers";
import { goersByName } from "@/features/itinerary/goers-by-name";
import type { Activity, Outfit, Person } from "@/lib/database.types";

type Someone = Pick<Person, "id" | "name">;
type Plan = Pick<Activity, "id" | "title" | "goers">;

/**
 * Who goes to a plan as far as anybody has said: whoever was tapped, else the
 * names it starts with, else null for everyone. Unlike `goersIn` it reads
 * nothing into whose clothes are picked. Somebody without a look for dinner
 * may still be coming, so ask this before leaving a person out of something.
 */
export function saidGoers(people: Someone[]): GoersOf {
  const byName = goersByName(people);
  const known = new Set(people.map(({ id }) => id));
  return (plan) => {
    // Somebody who has since been deleted is not anybody's answer.
    const picked = plan.goers?.filter((id) => known.has(id));
    return picked?.length ? picked : byName(plan);
  };
}

/**
 * Whether two plans are for different people, as far as anybody has said. For
 * travel times: nobody goes from the one to the other.
 */
export function apartFor(
  people: Someone[],
): (one: Plan, other: Plan) => boolean {
  const said = saidGoers(people);
  return (one, other) => apart(said(one), said(other));
}

/** Whether one person goes to a plan. For nobody in particular, always. */
export function goesTo(
  goers: readonly string[] | null,
  personId: string | null | undefined,
): boolean {
  return !goers || !personId || goers.includes(personId);
}

/**
 * Whether a look picked for a plan is worn there. Not while its owner isn't
 * going: then it waits, still picked, until they are again.
 */
export function wornAt(
  people: Someone[],
): (plan: Plan, look: Pick<Outfit, "person_id"> | undefined) => boolean {
  const said = saidGoers(people);
  // The look of somebody since deleted is nobody's in particular.
  const ownerOf = (look: Pick<Outfit, "person_id"> | undefined) =>
    people.find(({ id }) => id === look?.person_id)?.id;
  return (plan, look) => goesTo(said(plan), ownerOf(look));
}

/**
 * What to keep after a tap on somebody's face, or undefined for a tap that
 * would leave nobody going. Everyone is kept as null, the usual answer, but
 * written out where the plan's name or the clothes say otherwise: "Sam:
 * kayaks" with Alex tapped on is for both.
 */
export function afterTap(
  plan: Plan,
  people: Someone[],
  /** From `goersIn`. */
  goersOf: GoersOf,
  personId: string,
): string[] | null | undefined {
  const goes = saidGoers(people)(plan);
  const next = people
    .map(({ id }) => id)
    .filter((id) => goesTo(goes, id) !== (id === personId));
  if (next.length === 0) return undefined;
  const everyone = next.length === people.length;
  return everyone && !goersOf({ ...plan, goers: null }) ? null : next;
}
