import type { ReactNode } from "react";
import { removePlan, restorePlan } from "@/features/itinerary/actions";
import { putBackPlans } from "@/features/itinerary/change-actions";
import { getTripTimes } from "@/features/itinerary/check-queries";
import { dayContext } from "@/features/itinerary/day-problems";
import { placesFor } from "@/features/itinerary/fits";
import { listShelf } from "@/features/itinerary/queries";
import { planObject } from "@/features/plan-panel/track";
import { eachDay } from "@/lib/dates";
import { addIdeas, placePlan } from "./actions";
import { IdeaBoard } from "./idea-board";
import { suggestionFrom } from "./ideas";

/** More places than this is a list to read, not a suggestion. */
const SUGGESTED = 3;

/** Puts the shelf of ideas around the days of a trip. */
export async function IdeasShelf({
  spaceKey,
  tripId,
  children,
}: {
  spaceKey: string;
  tripId: string;
  children: ReactNode;
}) {
  const [{ trip, activities, known, now }, shelf] = await Promise.all([
    getTripTimes(spaceKey, tripId),
    listShelf(spaceKey, tripId),
  ]);
  const context = dayContext(activities, known);
  const days = eachDay(trip.start_date, trip.end_date);
  const left = now ? days.filter((day) => day >= now.day) : days;

  return (
    <IdeaBoard
      tripId={tripId}
      ideas={shelf.map((idea) => ({
        id: idea.id,
        title: idea.title,
        picture: planObject(idea),
        suggestions: placesFor(idea, activities, trip, context, now)
          .slice(0, SUGGESTED)
          .map(suggestionFrom),
      }))}
      pieces={Object.fromEntries(
        activities.map((plan) => [
          plan.id,
          { title: plan.title, picture: planObject(plan) },
        ]),
      )}
      days={left.length > 0 ? left : days}
      onAdd={addIdeas.bind(null, spaceKey, tripId)}
      onPlace={placePlan.bind(null, spaceKey)}
      onPutBack={putBackPlans.bind(null, spaceKey)}
      onDelete={removePlan.bind(null, spaceKey)}
      onRestore={restorePlan.bind(null, spaceKey)}
    >
      {children}
    </IdeaBoard>
  );
}
