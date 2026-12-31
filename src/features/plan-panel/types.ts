import type { WornPiece } from "@/features/outfits/outfit-figure";
import type { BagOnTrip } from "@/features/packing/bags";
import type { Scene } from "@/features/pictures/scenery";
import type { StillOpen } from "@/features/still-open/open";
import type { Reaching } from "@/features/travel/spare";
import type { PlanTiming } from "@/features/travel/timing";
import type { WayBack } from "@/features/travel/ways";
import type { Stamp } from "@/lib/clock";
import type {
  Activity,
  Outfit,
  PackingItem,
  Person,
  TravelMode,
} from "@/lib/database.types";
import type { PlanProblem } from "./problems";

/** Where a way starts. Without words to search for, wherever they are then. */
export type SetsOff = { plan: Activity; findOnMap: string | null };

/** The way back from a plan to where they are staying then, or home. */
export type PlanBack = {
  way: WayBack;
  /** Nothing comes after the plan, so the day ends there by itself. */
  ends: boolean;
};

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
  /**
   * Where they set off from: the day's plan before it, or else where they
   * slept the night before.
   */
  from: SetsOff | null;
  /**
   * For a stay: where they come back to it from on each later night, by day.
   * The way there on the day they arrive is `from`.
   */
  nights: Record<string, { from: SetsOff | null; minutes: number | null }>;
  /** Null when there is nowhere to go back to, or the way is planned. */
  back: PlanBack | null;
  /** What doesn't work about it, if anything. */
  problem: PlanProblem | null;
  /** What isn't sure about it yet, such as its booking. */
  open: StillOpen | null;
  /** The ids of the outfits picked for it. */
  worn: string[];
  /** The address of their own photo of it. */
  photo: string | null;
  /** The address of the picture of its ticket. */
  ticket: string | null;
  /** The scenery it is in. */
  scene: Scene;
};

export type LookPiece = WornPiece &
  Pick<PackingItem, "packed" | "packed_at" | "wearing"> & {
    /** Only for one in no bag: all of it, to put it in one when it is packed. */
    loose?: PackingItem;
  };

/** An outfit with its pieces, as the panel draws it. */
export type OpenableLook = { outfit: Outfit; pieces: LookPiece[] };

/** What is the same for every plan of the trip. */
export type TripFacts = {
  spaceKey: string;
  tripId: string;
  /** How the travellers usually get around. */
  tripMode: TravelMode;
  start_date: string;
  end_date: string;
  /** Every day of the plan, for moving to. */
  days: string[];
  looks: OpenableLook[];
  /** The bags that come along. */
  bags: BagOnTrip[];
  people: Person[];
  /** The id of whoever uses this device, if they have said. */
  me: string | null;
  /** The household's address, if they gave it. */
  home: string | null;
  /** The traveller's time when the page was made, if it is known. */
  nowOnServer: Stamp | null;
  /** Whether bookings can be looked for in her Gmail. */
  canReadMail: boolean;
};

/**
 * What the panel opens on: the plan itself, or straight to one part of it.
 * "edit" is the plan with every row ready to be changed, also when it is over.
 */
export type PanelView =
  | "plan"
  | "edit"
  | "name"
  | "when"
  /** When a stay ends: the same part as "when", on its other end. */
  | "checkout"
  | "reschedule"
  | "place"
  | "getting"
  | "booking"
  /** Its phone and website: the same part as "booking", with "More" open. */
  | "contact"
  | "note"
  | "who"
  | "picture"
  | "outfits";
