"use client";

import { MapPin } from "lucide-react";
import { useMemo } from "react";
import { SuggestedPlaceChip } from "@/features/add-plan/plan-chips";
import type { PlanChange } from "@/features/itinerary/change-plan";
import { placesOnTrip } from "@/features/places/suggest";
import type { Activity } from "@/lib/database.types";
import { EditRow, LINE } from "./parts";
import { placedBeside, placelessOf } from "./placeless";

/**
 * A plan without a place, with where it may well be when the trip knows one.
 * The map is only asked once somebody opens the list of places.
 */
export function NoPlace({
  activity,
  plans,
  onTake,
  onOpen,
}: {
  activity: Activity;
  /** Every plan of the trip. */
  plans: Activity[];
  onTake: (words: string, change: PlanChange) => void;
  onOpen: () => void;
}) {
  const [likely] = useMemo(() => {
    const open = placelessOf(activity);
    return open ? placesOnTrip(open, placedBeside(plans, activity.id)) : [];
  }, [activity, plans]);
  if (!likely) {
    return <EditRow icon={MapPin} title="No place yet" onOpen={onOpen} />;
  }
  return (
    <li className={`py-2 ${LINE}`}>
      <SuggestedPlaceChip
        place={likely}
        onTake={() => onTake(`At ${likely.name}`, likely.pick.choice)}
        onOpen={onOpen}
      />
    </li>
  );
}
