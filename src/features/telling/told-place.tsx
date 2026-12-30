"use client";

import { useState } from "react";
import type { Draft } from "@/features/add-plan/draft";
import { PlaceLine } from "@/features/add-plan/place-line";
import { PlaceChip, SuggestedPlaceChip } from "@/features/add-plan/plan-chips";
import { hasOnePlace, placeInName, placeName } from "@/features/add-plan/where";
import { knownPlaces } from "@/features/places/known";
import type { PickedPlace } from "@/features/places/use-places";
import { useSuggestedPlaces } from "@/features/places/use-suggested";
import type { Activity } from "@/lib/database.types";

export type Places = {
  spaceKey: string;
  tripId: string;
  /** The plans with a place, and where they sleep. */
  placed: Activity[];
  home: string | null;
};

type Asked = Places & {
  draft: Draft;
  /** Its day, or the one in view while it has none. */
  near: string;
};

function usePlaceOf({
  draft,
  near,
  isListed,
  ...on
}: Asked & { isListed: boolean }) {
  const { title, category, when, goesTo, place } = draft;
  const places = knownPlaces(on.placed, near, on.home);
  const name = placeName(draft, places);
  const { places: nearby, isLooking } = useSuggestedPlaces({
    spaceKey: on.spaceKey,
    tripId: on.tripId,
    plan:
      hasOnePlace(draft) && (isListed || !name)
        ? {
            title,
            category,
            day: near,
            at: when && "at" in when ? when.at : null,
          }
        : null,
    plans: on.placed,
    isListed,
  });
  const says = (goesTo ? name : place?.says) ?? "";
  return { places, name, nearby, isLooking, says };
}

/**
 * Where a plan on the list is. A place nobody named is only offered: it is
 * the plan's once it is tapped, and the plan is saved without one otherwise.
 */
export function ToldPlace({
  onTake,
  onOpen,
  isShown,
  ...asked
}: Asked & {
  onTake: (place: PickedPlace) => void;
  /** Shows all places to pick from. */
  onOpen: () => void;
  /** Also says "Where?" when there is nothing to offer. */
  isShown: boolean;
}) {
  const { name, nearby } = usePlaceOf({ ...asked, isListed: false });
  if (!hasOnePlace(asked.draft)) return null;
  if (!name && nearby.length > 0) {
    return (
      <SuggestedPlaceChip
        place={nearby[0]}
        onTake={() => onTake(nearby[0].pick)}
        onOpen={onOpen}
      />
    );
  }
  return isShown ? <PlaceChip name={name} onOpen={onOpen} /> : null;
}

/** The places for one plan, in place of the list. */
export function PickToldPlace({
  onPick,
  onBack,
  ...asked
}: Asked & {
  onPick: (place: PickedPlace | null) => void;
  onBack: () => void;
}) {
  const { spaceKey, tripId, draft, near } = asked;
  const { places, name, nearby, isLooking, says } = usePlaceOf({
    ...asked,
    isListed: true,
  });
  const [text, setText] = useState(says);
  return (
    <PlaceLine
      spaceKey={spaceKey}
      tripId={tripId}
      day={near}
      name={draft.title}
      places={
        // A stay is itself where they stay.
        draft.category === "lodging"
          ? places.filter(({ kind }) => kind === "used")
          : places
      }
      value={{
        location: draft.place?.choice.location ?? null,
        goes_to: draft.goesTo,
      }}
      says={says}
      text={text}
      nearby={nearby}
      isLooking={isLooking}
      toFind={name ? null : placeInName(draft)}
      onType={setText}
      onPick={onPick}
      onBack={onBack}
    />
  );
}
