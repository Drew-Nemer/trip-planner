import type { ActivityCategory, ActivityStatus } from "@/lib/database.types";

/** What the overview shows about one plan, in a shape that can be sent to the browser. */
export type PlanView = {
  id: string;
  title: string;
  day: string;
  start_time: string | null;
  end_time: string | null;
  status: ActivityStatus;
  /** What kind of plan it is, for its icon. */
  category: ActivityCategory;
  /** The place on the map, when there is one to look up. */
  mapHref: string | null;
  /** Directions there from wherever this device is. */
  directionsHref: string | null;
  /** The drive there, once it is known. Clock times are "HH:MM". */
  drive: {
    minutes: number;
    from: string;
    leaveBy: string | null;
    getReadyBy: string | null;
  } | null;
  /** What is being worn for it. */
  outfits: { id: string; name: string; href: string }[];
  /** The pieces of those outfits, each counted once, and how many are not packed yet. */
  pieces: number;
  toPack: number;
};

/** Google Maps directions that start from the device's own position. */
export function directionsFromHere(to: string): string {
  const params = new URLSearchParams({ api: "1", destination: to });
  return `https://www.google.com/maps/dir/?${params}`;
}
