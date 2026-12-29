import type { WornPiece } from "@/features/outfits/outfit-figure";
import type { Reaching } from "@/features/travel/getting-there";
import type { PlanTiming } from "@/features/travel/timing";
import type {
  Activity,
  Outfit,
  PackingItem,
  Person,
  TravelMode,
} from "@/lib/database.types";

/** A plan with what the app has worked out about it. */
export type OpenablePlan = {
  activity: Activity;
  timing?: PlanTiming;
  /** What can be picked about getting there, unless it is the journey itself. */
  reaching: Reaching | null;
  /** When the traveller's own "Get ready" before it starts, if there is one. */
  readyAt: string | null;
  /** What to search the map for to find it, if anything. */
  findOnMap: string | null;
  /** The same for the day's plan before it, for directions. */
  comingFrom: string | null;
  /** The ids of the outfits picked for it. */
  worn: string[];
};

export type LookPiece = WornPiece & Pick<PackingItem, "packed" | "packed_at">;

/** An outfit with its pieces, as the panel draws it. */
export type OpenableLook = { outfit: Outfit; pieces: LookPiece[] };

/** What is the same for every plan of the trip. */
export type TripFacts = {
  spaceKey: string;
  tripId: string;
  /** How the travellers usually get around. */
  tripMode: TravelMode;
  tripEnd: string;
  /** Every day of the plan, for moving to. */
  days: string[];
  looks: OpenableLook[];
  people: Person[];
};

/**
 * What the panel is showing: the plan itself, or one of the few things that
 * need the whole panel, with a way back.
 */
export type PanelView = "plan" | "edit" | "move" | "outfits";
