import type { ToPack } from "@/features/board/stops";
import { isToPack } from "@/features/packing/leg";
import { type Figure, figureOf } from "@/features/spaces/avatar";
import type { Activity, PackingItem, Person } from "@/lib/database.types";
import { formatTime, formatWeekday } from "@/lib/dates";
import { shownChoice } from "../choices";
import { slotFor } from "../garments";
import { isLocked } from "../looks";
import type { WornPiece } from "../outfit-figure";
import type { OutfitView } from "../queries";
import { type Stand, shelvesFor } from "../wardrobe/shelves";
import type { Behind } from "./place-behind";

/** One person as she goes to one plan. */
export type Dressed = {
  outfitId: string;
  /** Whose look it is: null for one that anybody can wear. */
  name: string | null;
  figure?: Figure;
  styling: string | null;
  /** What she has on in each choice, A first. */
  choices: WornPiece[][];
  /** The choice that counts, from 0. */
  counts: number;
  /** What is not in a bag yet, for each choice. */
  toPack: ToPack[][];
};

/** One place in the carousel: a plan or a part of a day, and who goes. */
export type Slide = {
  /** The plan it is about, or the look where there is none. */
  key: string;
  title: string;
  /** Null for a look that has no day yet. */
  day: string | null;
  /** "Sun 10:15 PM", or whichever half is known. */
  when: string;
  /** In minutes after midnight, for the order and the light. */
  minutes: number;
  plan: Activity | null;
  /** Nobody while nothing is chosen for the plan. */
  dressed: Dressed[];
  /** A look that was started for it and has nothing on yet. */
  started: string | null;
};

/** The same with what is behind her, as the page draws it. */
export type SlideInPlace = Omit<Slide, "plan" | "minutes"> &
  Behind & {
    /**
     * Where nothing is chosen: whose look a tap starts, for a plan or, on a
     * trip without any, for a place in a day.
     */
    toDress:
      | ({ wearer: string | null } & (
          | { plan: Pick<Activity, "id" | "title" | "goers"> }
          | { day: string; place: number }
        ))
      | null;
  };

const drawn = (pieces: PackingItem[]): WornPiece[] =>
  pieces.map((piece) => ({
    id: piece.id,
    name: piece.name,
    slot: slotFor(piece),
    look: piece.look,
  }));

const dress = (outfit: OutfitView, wearer: Person | null): Dressed => ({
  outfitId: outfit.id,
  name: outfit.person_id ? (wearer?.name ?? null) : null,
  figure: wearer ? figureOf(wearer.avatar) : undefined,
  styling: outfit.styling,
  choices: outfit.looks.map(drawn),
  counts: shownChoice(outfit) - 1,
  toPack: outfit.looks.map((pieces) =>
    isLocked(outfit)
      ? []
      : pieces.filter(isToPack).map((piece) => ({
          ...drawn([piece])[0],
          packed: false,
          packed_at: piece.packed_at,
        })),
  ),
});

function whenOf(day: string | null, plan: Activity | null): string {
  const time = plan?.start_time && formatTime(plan.start_time);
  const name = day && formatWeekday(day);
  if (!name) return "No day yet";
  return time ? `${name.slice(0, 3)} ${time}` : name;
}

/** Whether a look is hers: her own, or one that belongs to nobody known. */
const isFor = (whose: string | null, person: Person | null, people: Person[]) =>
  person === null ||
  whose === person.id ||
  !people.some(({ id }) => id === whose);

/**
 * Every look of the trip in the order it is worn, one place for each plan.
 * With several people shown, those who go to the same plan share its place.
 * A plan that nobody has a look for is there as well, to choose one.
 */
export function slidesFor({
  shown,
  ...trip
}: {
  days: string[];
  outfits: OutfitView[];
  activities: Activity[];
  people: Person[];
  /** Whose looks: null is in it for a household without any people. */
  shown: (Person | null)[];
}): Slide[] {
  // Each plan or part of a day once, by its plan or else its look.
  const places = new Map<string, { day: string | null; stand: Stand }>();
  for (const person of shown) {
    for (const { day, stands } of shelvesFor({ ...trip, person })) {
      for (const stand of stands) {
        const key = stand.plan?.id ?? stand.outfit?.id;
        if (key && !places.has(key)) places.set(key, { day, stand });
      }
    }
  }

  return [...places]
    .flatMap(([key, { day, stand }]): Slide[] => {
      const { plan, place } = stand;
      const worn = trip.outfits.filter((outfit) =>
        plan
          ? outfit.plans.some(({ id }) => id === plan.id)
          : outfit.id === key,
      );
      const taken = new Set<string>();
      const looksOf = shown.map((person) =>
        worn.flatMap((outfit) => {
          const isHers = isFor(outfit.person_id, person, trip.people);
          // One that anybody can wear is on one of them, not on each.
          if (!isHers || outfit.pieces.length === 0 || taken.has(outfit.id)) {
            return [];
          }
          taken.add(outfit.id);
          return [dress(outfit, person)];
        }),
      );
      const slide = {
        title: plan?.title ?? stand.name,
        day,
        when: whenOf(day, plan),
        minutes: place,
        plan,
      };
      // Two looks of hers for one plan come one after the other.
      const count = Math.max(...looksOf.map((looks) => looks.length));
      if (count === 0) {
        const started = worn[0]?.id ?? null;
        return plan ? [{ ...slide, key, dressed: [], started }] : [];
      }
      return Array.from({ length: count }, (_, at) => {
        const dressed = looksOf.flatMap((looks) => looks[at] ?? []);
        return {
          ...slide,
          key: at === 0 ? key : dressed[0].outfitId,
          dressed,
          started: null,
        };
      });
    })
    .sort(
      (a, b) =>
        (a.day ?? "9999").localeCompare(b.day ?? "9999") ||
        a.minutes - b.minutes,
    );
}

/** The place an address names, by its plan or by a look worn there. */
export const placeNamed = (
  slides: Pick<Slide, "key" | "dressed">[],
  at: string | null | undefined,
): number =>
  slides.findIndex(
    ({ key, dressed }) =>
      key === at || dressed.some(({ outfitId }) => outfitId === at),
  );

/**
 * Where the carousel opens: at the look the address names, or else at the
 * next one worn from now. Before and after the trip that is the first.
 */
export function openAt(
  slides: Slide[],
  at: string | undefined,
  now: { today: string; minutes: number } | null,
): number {
  const named = placeNamed(slides, at);
  if (named >= 0) return named;
  // Coming from another day of the trip, "next" is counted from that day on.
  const isDay = at !== undefined && /^\d{4}-\d\d-\d\d$/.test(at);
  const from = isDay && at !== now?.today ? { today: at, minutes: 0 } : now;
  const next = slides.findIndex(
    ({ day, minutes }) =>
      from &&
      day &&
      (day > from.today || (day === from.today && minutes >= from.minutes)),
  );
  // A day after the last look goes back to that one.
  if (next < 0 && isDay && at !== now?.today) {
    const last = slides.findLastIndex(({ day }) => day !== null && day < at);
    return Math.max(0, last);
  }
  return Math.max(0, next);
}
