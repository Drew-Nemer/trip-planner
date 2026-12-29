import { nameBesidePlan } from "@/features/outfits/name";
import type { Activity, Outfit } from "@/lib/database.types";

/**
 * What a look is called in a plan that is open. One nobody named is called by
 * the plan it is for, which there would only say it twice.
 */
export const lookName = (
  outfit: Outfit,
  plan: Pick<Activity, "title">,
): string =>
  outfit.own_name === null && outfit.name.startsWith(plan.title)
    ? nameBesidePlan(outfit)
    : outfit.name;
