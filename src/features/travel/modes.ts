import {
  Bus,
  Car,
  CarTaxiFront,
  Footprints,
  type LucideIcon,
  Plane,
  Ship,
  TrainFront,
} from "lucide-react";
import type { Activity, TravelMode } from "@/lib/database.types";

/**
 * The ways of getting to a plan. The app can estimate a journey by road, so
 * a car or a ride gets a "leave by" from that estimate. A shuttle or a bus
 * runs to its own timetable: the road time is still worth showing, but when
 * to leave is only known once the traveller says. A walk is guessed from the
 * distance. A train, plane or ferry is never guessed at.
 */
export const TRAVEL_MODES: Record<
  TravelMode,
  {
    label: string;
    /** As in "18 min by shuttle". */
    by: string;
    icon: LucideIcon;
    /** Goes by road, so the road estimate says how long the ride is. */
    byRoad: boolean;
    /** Leaves when you do, so the estimate also says when to set off. */
    ownPace: boolean;
    /** Minutes to spare when a plan is reached this way. */
    spare: number;
    /** Minutes to be there ahead when it is what you are catching. */
    wait: number;
    /** Where that wait is, as in "30 min at the station". */
    waitAt: string;
  }
> = {
  drive: {
    label: "Car",
    by: "drive",
    icon: Car,
    byRoad: true,
    ownPace: true,
    spare: 10,
    wait: 0,
    waitAt: "to spare",
  },
  ride: {
    label: "Taxi or ride",
    by: "by taxi",
    icon: CarTaxiFront,
    byRoad: true,
    ownPace: true,
    spare: 10,
    wait: 0,
    waitAt: "to spare",
  },
  shuttle: {
    label: "Shuttle",
    by: "by shuttle",
    icon: Bus,
    byRoad: true,
    ownPace: false,
    spare: 10,
    wait: 10,
    waitAt: "at the stop",
  },
  bus: {
    label: "Bus",
    by: "by bus",
    icon: Bus,
    byRoad: true,
    ownPace: false,
    spare: 10,
    wait: 15,
    waitAt: "at the stop",
  },
  train: {
    label: "Train",
    by: "by train",
    icon: TrainFront,
    byRoad: false,
    ownPace: false,
    spare: 10,
    wait: 30,
    waitAt: "at the station",
  },
  plane: {
    label: "Plane",
    by: "by plane",
    icon: Plane,
    byRoad: false,
    ownPace: false,
    spare: 10,
    wait: 120,
    waitAt: "at the airport",
  },
  ferry: {
    label: "Ferry",
    by: "by ferry",
    icon: Ship,
    byRoad: false,
    ownPace: false,
    spare: 10,
    wait: 30,
    waitAt: "at the dock",
  },
  walk: {
    label: "On foot",
    by: "on foot",
    icon: Footprints,
    byRoad: false,
    ownPace: true,
    spare: 5,
    wait: 0,
    waitAt: "to spare",
  },
};

export const TRAVEL_MODE_VALUES = Object.keys(TRAVEL_MODES) as TravelMode[];

const WORDS: [TravelMode, RegExp][] = [
  ["plane", /\b(flight|fly|flying|plane)\b/i],
  ["train", /\b(train|amtrak|rail|subway|metro|tram)\b/i],
  ["shuttle", /\bshuttle\b/i],
  ["bus", /\b(bus|coach|greyhound)\b/i],
  ["ferry", /\b(ferry|boat)\b/i],
  ["ride", /\b(uber|lyft|taxi|cab|rideshare|ride share)\b/i],
  ["walk", /\b(walk|walking|on foot|stroll)\b/i],
  ["drive", /\b(drive|driving|rental car|road trip)\b/i],
];

/**
 * The way of travelling a line of text names, if it names one. The first one
 * named is how it goes and a later one is where to: "Drive to the train" is
 * a drive. An airport on its own means a plane.
 */
export function travelModeIn(text: string): TravelMode | null {
  const [first] = WORDS.flatMap(([mode, pattern]) => {
    const at = text.search(pattern);
    return at === -1 ? [] : { mode, at };
  }).sort((a, b) => a.at - b.at);
  if (first) return first.mode;
  return /\bairport\b/i.test(text) ? "plane" : null;
}

/** How a journey goes: as it was set, or as its name says. */
export function modeOf(
  plan: Pick<Activity, "title" | "travel_mode">,
): TravelMode | null {
  return plan.travel_mode ?? travelModeIn(plan.title);
}
