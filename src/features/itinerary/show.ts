import type { Activity } from "@/lib/database.types";

/** What the plan can be narrowed to. Lives in the address as `?show=`. */
export const SHOWS = {
  all: { tab: "All", none: "plans" },
  stays: { tab: "Stays", none: "stays" },
  travel: { tab: "Travel", none: "travel" },
  food: { tab: "Food", none: "food plans" },
  todo: { tab: "Things to do", none: "things to do" },
  maybe: { tab: "Maybes", none: "maybes" },
} as const;

export type Show = keyof typeof SHOWS;

export const SHOW_VALUES = Object.keys(SHOWS) as Show[];

/** Anything unknown in the address shows everything. */
export function readShow(value: string | string[] | undefined): Show {
  return typeof value === "string" && Object.hasOwn(SHOWS, value)
    ? (value as Show)
    : "all";
}

/** Whether a plan belongs under a tab. */
export function shows(
  show: Show,
  plan: Pick<Activity, "category" | "status">,
): boolean {
  switch (show) {
    case "all":
      return true;
    case "maybe":
      return plan.status === "idea";
    case "stays":
      return plan.category === "lodging";
    case "travel":
      return plan.category === "travel";
    case "food":
      return plan.category === "food";
    case "todo":
      return !["lodging", "travel", "food"].includes(plan.category);
  }
}
