"use client";

import { ExternalLink } from "lucide-react";
import { type ReactNode, useCallback, useMemo, useRef } from "react";
import { CopyButton } from "@/components/copy-button";
import { mapLink } from "@/features/itinerary/maps";
import { findPlaces } from "@/features/places/find-actions";
import type { KnownPlace } from "@/features/places/known";
import { isAt } from "@/features/places/picking";
import { type PickedPlace, usePlaces } from "@/features/places/use-places";
import { useSuggestedPlaces } from "@/features/places/use-suggested";
import type { Activity } from "@/lib/database.types";
import { ACTION, hasTwoPlaces, OutLink } from "./edit-side";
import { placedBeside, placelessOf } from "./placeless";
import { SavedText, type SavedTextHandle } from "./saved-text";
import type { OpenablePlan, TripFacts } from "./types";
import { useEdits } from "./use-plan-edits";

/** Where a plan is. A place used before is a tap, and is never typed twice. */
export function PlacePart({
  plan,
  activity,
  trip,
  plans,
  places,
  onPicked,
}: {
  plan: OpenablePlan;
  activity: Activity;
  trip: TripFacts;
  /** Every plan of the trip. */
  plans: Activity[];
  places: KnownPlace[];
  onPicked: () => void;
}) {
  const { location, located_as } = activity;
  // Not while a new address has yet to be looked up.
  const isLost =
    location !== null &&
    activity.lat === null &&
    located_as !== null &&
    located_as.startsWith(location);
  const about = (
    <>
      {isLost && (
        <p className="text-sm font-semibold text-muted-foreground">
          Not found on the map, so there is no travel time. The street and the
          town usually help.
        </p>
      )}
      <div className="flex flex-wrap gap-2 empty:hidden">
        {plan.findOnMap && (
          <OutLink href={mapLink(plan.findOnMap)} icon={ExternalLink}>
            Open in Maps
          </OutLink>
        )}
        {/* For a taxi, or a message to someone who comes along. */}
        {location && (
          <CopyButton
            text={location}
            label="Copy the address"
            className={ACTION}
          />
        )}
      </div>
    </>
  );
  return hasTwoPlaces(activity) ? (
    <TwoPlaces activity={activity}>{about}</TwoPlaces>
  ) : (
    <OnePlace
      activity={activity}
      trip={trip}
      plans={plans}
      places={places}
      onPicked={onPicked}
    >
      {about}
    </OnePlace>
  );
}

/** A train leaves from one station and arrives at another. */
function TwoPlaces({
  activity,
  children,
}: {
  activity: Activity;
  children: ReactNode;
}) {
  const { change } = useEdits();
  return (
    <div className="space-y-4">
      <SavedText
        label="Leaves from"
        value={activity.location}
        maxLength={300}
        leads={!activity.location}
        placeholder="South Station"
        onSave={(location) => change({ location })}
      />
      <SavedText
        label="Arrives at"
        value={activity.arrives_at}
        maxLength={300}
        placeholder="Moynihan Train Hall"
        onSave={(arrives_at) => change({ arrives_at })}
      />
      {children}
    </div>
  );
}

function OnePlace({
  activity,
  trip: { spaceKey, tripId },
  plans,
  places,
  onPicked,
  children,
}: {
  activity: Activity;
  trip: TripFacts;
  plans: Activity[];
  places: KnownPlace[];
  onPicked: () => void;
  /** About the place it is at now. */
  children: ReactNode;
}) {
  const { change } = useEdits();
  const field = useRef<SavedTextHandle>(null);
  const { day, goes_to } = activity;
  const at = places.find((place) => isAt(place, activity));
  const says = (goes_to && at?.name) || activity.location;

  const pick = async ({ choice, says: next, point }: PickedPlace) => {
    field.current?.show(next);
    onPicked();
    if (!(await change(choice, point))) field.current?.show(says ?? "");
  };
  const save = async (words: string | null) => {
    if (words === null) return change({ location: null, goes_to: null });
    const place = await settle(words);
    const isKept = !place || (await change(place.choice, place.point));
    const next = place ? place.says : (says ?? "");
    if (isKept && next !== words) field.current?.show(next);
    return isKept;
  };
  const find = useCallback(
    (words: string) => findPlaces(spaceKey, tripId, day, words),
    [spaceKey, tripId, day],
  );
  const placed = useMemo(
    () => placedBeside(plans, activity.id),
    [plans, activity.id],
  );
  const { places: suggested, isLooking } = useSuggestedPlaces({
    spaceKey,
    tripId,
    plan: placelessOf(activity),
    plans: placed,
    isListed: true,
  });
  const { rows, settle, isTyping, type, enter } = usePlaces({
    places,
    suggested,
    value: activity,
    find,
    onPick: (place) => void pick(place),
    onNothing: () => void field.current?.save(),
  });

  return (
    <div className="space-y-2">
      <SavedText
        ref={field}
        label="Where"
        value={says}
        // Links are long.
        maxLength={1000}
        leads={
          places.length === 0 && !says && !isLooking && suggested.length === 0
        }
        placeholder="Name, address or map link"
        onType={type}
        onEnter={enter}
        onSave={save}
      />
      {rows}
      {!isTyping && isLooking && (
        <p className="text-[15px] font-semibold text-muted-foreground">
          Looking for places nearby…
        </p>
      )}
      {!isTyping && children}
    </div>
  );
}
