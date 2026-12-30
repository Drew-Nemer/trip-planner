import type { StaticImageData } from "next/image";
import type { PlanSlot } from "@/features/itinerary/slots";
import type { Stamp } from "@/lib/clock";
import type { ActivityStatus } from "@/lib/database.types";

/** What stands for a plan: a building, a ride, or the thing itself. */
export type PlanPicture = {
  image: StaticImageData;
  /** Its glowing windows, to lay over it in the evening. */
  lights?: StaticImageData;
  /** In the middle of its trip rather than at the start of it. */
  isRide: boolean;
};

/** A plan as every zoom of the calendar draws it. */
export type CalendarPlan = {
  /** The plan's id, with ":out" behind it for the end of a stay. */
  key: string;
  id: string;
  day: string;
  title: string;
  /** Without the name in front of it: "Kayaks" for "Sam: kayaks". */
  short: string;
  status: ActivityStatus;
  /** Minutes after midnight, or null while it has no hour. */
  start: number | null;
  /** When it ends that day, stated or assumed. */
  end: number | null;
  /** Somebody said when it ends; else that is a guess. */
  hasEnd: boolean;
  /** Where it stands in the day without an hour: "in the afternoon". */
  place: number | null;
  /** The same in a word: "Afternoon". */
  part: string | null;
  /** A point in the day, drawn as one line: getting up, checking out. */
  isMoment: boolean;
  /** Checking in: it opens the door, it does not last. */
  isStay: boolean;
  picture: PlanPicture;
  /** Who goes, or null for everyone. */
  goers: string[] | null;
  /** The same, but only if somebody said so rather than their looks. */
  said: string[] | null;
  /** When it was added, to find the one that was just put in. */
  created_at: string;
  /** Ids of the looks worn for it, of whoever is shown. */
  worn: string[];
  /** Those of them that were not worn for the plan before it that day. */
  changes: string[];
  /** It wants a look and nobody shown has one. */
  isBare: boolean;
  /** It may be dragged to another time. */
  moves: boolean;
  /** Its times as they are saved, to move it and to put it back. */
  slot: PlanSlot;
  overAt: Stamp | null;
};

/** A look worn at a time of day that has no plan. */
export type CalendarStand = {
  key: string;
  day: string;
  /** Minutes after midnight, for the order only. */
  at: number;
  name: string;
};

/** The place a run of days is spent in. */
export type CalendarPlace = {
  /** Null for a trip whose stops have no names yet. */
  name: string | null;
  /** The first and the last of its days, counted from 0. */
  from: number;
  to: number;
  /** The wide picture of its scenery. */
  scenery: string;
  night: { phone: StaticImageData; desk: StaticImageData };
};

export type CalendarDay = {
  day: string;
  high: number | null;
  plans: CalendarPlan[];
  stands: CalendarStand[];
  /** Where the night is spent, or null when it is not in the trip. */
  tonight: CalendarPlan | null;
  /** A night of the trip with no place to stay. */
  isStayMissing: boolean;
};
