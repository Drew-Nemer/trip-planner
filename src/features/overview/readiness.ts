import { byTime } from "@/features/itinerary/days";
import type { OutfitView } from "@/features/outfits/queries";
import type { Activity, PackingItem } from "@/lib/database.types";

export type DayOutfit = {
  id: string;
  name: string;
  person_id: string | null;
  /** Its pieces, the ones still to pack first. */
  pieces: PackingItem[];
};

export type DayPlan = {
  id: string;
  title: string;
  start_time: string | null;
  outfits: DayOutfit[];
};

/** One day of the trip checked against the suitcase. */
export type DayReadiness = {
  day: string;
  /** The day's firm plans in the order they happen. */
  plans: DayPlan[];
  /** How many of them someone has picked an outfit for. */
  dressed: number;
  /** The pieces the day's outfits call for, each counted once. */
  pieces: number;
  /** How many of those are not packed yet. */
  toPack: number;
};

/**
 * For each day: its plans, what is worn for each, and whether those pieces
 * are in the bag. This is what lets someone see that the packing matches the
 * trip without holding the whole trip in their head.
 */
export function dayReadiness(
  days: string[],
  activities: Activity[],
  outfits: OutfitView[],
): DayReadiness[] {
  return days.map((day) => {
    const plans = activities
      .filter(
        (activity) =>
          activity.day === day &&
          activity.status !== "idea" &&
          activity.status !== "skipped",
      )
      .sort(byTime)
      .map((activity) => ({
        id: activity.id,
        title: activity.title,
        start_time: activity.start_time,
        outfits: outfits
          .filter((outfit) =>
            outfit.plans.some((plan) => plan.id === activity.id),
          )
          .map((outfit) => ({
            id: outfit.id,
            name: outfit.name,
            person_id: outfit.person_id,
            pieces: [...outfit.pieces].sort(
              (a, b) => Number(a.packed) - Number(b.packed),
            ),
          })),
      }));
    const pieces = new Map(
      plans
        .flatMap((plan) => plan.outfits)
        .flatMap((outfit) => outfit.pieces)
        .map((piece) => [piece.id, piece]),
    );
    return {
      day,
      plans,
      dressed: plans.filter((plan) => plan.outfits.length > 0).length,
      pieces: pieces.size,
      toPack: [...pieces.values()].filter((piece) => !piece.packed).length,
    };
  });
}
