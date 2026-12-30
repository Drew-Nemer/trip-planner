import type { Activity, Outfit, TimeOfDay } from "@/lib/database.types";
import type { Leaving } from "./leavings";

/** Looks for these parts of a day are on before anyone has left. */
const BEFORE_LEAVING: TimeOfDay[] = ["travel", "morning", "daytime"];

type Look = Pick<Outfit, "id" | "person_id" | "day" | "time_of_day"> & {
  plans: Pick<Activity, "id" | "day" | "start_time" | "status">[];
};

/**
 * Which look each person walks out in on a day of leaving: the one for the
 * journey, or else the first of the day. A look for later that day, at the
 * next place, still has to go in the bag.
 */
export function walksOutIn<Outfit extends Look>(
  outfits: Outfit[],
  { day, ride, by }: Pick<Leaving, "day" | "ride" | "by">,
): Outfit[] {
  const until = ride?.startTime ?? by ?? ride?.arrives ?? "12:00";
  const at = (outfit: Outfit): string | null => {
    const plans = outfit.plans.filter(
      (plan) => plan.day === day && plan.status !== "skipped",
    );
    if (plans.some((plan) => plan.id === ride?.id)) return "";
    const first = plans
      .flatMap((plan) => plan.start_time?.slice(0, 5) ?? [])
      .sort()[0];
    if (first) return first <= until ? first : null;
    if (outfit.day !== day && plans.length === 0) return null;
    const part = outfit.time_of_day;
    if (part === null) return "~";
    return BEFORE_LEAVING.includes(part)
      ? `~${BEFORE_LEAVING.indexOf(part)}`
      : null;
  };
  const first = new Map<string | null, { outfit: Outfit; at: string }>();
  for (const outfit of outfits) {
    const when = at(outfit);
    if (when === null) continue;
    const known = first.get(outfit.person_id);
    if (!known || when < known.at) {
      first.set(outfit.person_id, { outfit, at: when });
    }
  }
  return [...first.values()].map(({ outfit }) => outfit);
}
