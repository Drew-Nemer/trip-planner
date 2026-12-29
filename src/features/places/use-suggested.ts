"use client";

import { useEffect, useMemo, useState } from "react";
import { useConnected } from "@/components/connection";
import type { Activity } from "@/lib/database.types";
import {
  type Placeless,
  placesOnTrip,
  placeWanted,
  type SuggestedPlace,
  stayFor,
} from "./suggest";
import { suggestPlaces } from "./suggest-actions";

/** A kind is known from its word, so it is asked almost at once. */
const KIND_MS = 400;
/** A name is asked for when it is typed out, not for each of its letters. */
const NAME_MS = 900;

/** Asked before while this page is open. */
const answers = new Map<string, Promise<SuggestedPlace[] | null>>();

/**
 * Where a plan that is being typed may be. What the trip knows is there at
 * once; the map is only asked when the trip knows nothing, or when somebody
 * asks for a list. Without a connection there is simply nothing to offer.
 */
export function useSuggestedPlaces({
  spaceKey,
  tripId,
  plan,
  plans,
  isListed,
}: {
  spaceKey: string;
  tripId: string;
  /** Null when it has a place already, or can't have one. */
  plan: Placeless | null;
  /** The plans with a place, and where they sleep. */
  plans: Activity[];
  /** True while the places are shown to pick from, also the restaurants. */
  isListed: boolean;
}): { places: SuggestedPlace[]; isLooking: boolean } {
  const isConnected = useConnected();
  const { title = "", category = "activity", day = "", at = null } = plan ?? {};
  const known = useMemo(
    () => (title ? placesOnTrip({ title, category, day, at }, plans) : []),
    [title, category, day, at, plans],
  );
  const wanted = title ? placeWanted({ title, category }) : null;
  const isName = wanted !== null && "name" in wanted;
  const what = wanted && ("name" in wanted ? wanted.name : wanted.kind.key);
  const isOffered =
    isName || (wanted !== null && "kind" in wanted && !wanted.kind.isTaste);
  const stay = title ? stayFor(plans, { title, category, day, at }) : undefined;
  const key =
    isConnected && what && (isListed || (isOffered && known.length === 0))
      ? [tripId, stay?.id ?? day, stay?.location, category, what].join("\n")
      : null;

  const [found, setFound] = useState<{
    key: string;
    places: SuggestedPlace[];
  } | null>(null);
  useEffect(() => {
    if (!key) return;
    let isOver = false;
    const ask = async () => {
      const answer =
        answers.get(key) ??
        suggestPlaces(spaceKey, tripId, { title, category, day, at }).catch(
          () => null,
        );
      answers.set(key, answer);
      const places = await answer;
      // It may work the next time.
      if (!places) answers.delete(key);
      if (!isOver) setFound({ key, places: places ?? [] });
    };
    const wait = answers.has(key) || isListed ? 0 : isName ? NAME_MS : KIND_MS;
    const timer = setTimeout(ask, wait);
    return () => {
      isOver = true;
      clearTimeout(timer);
    };
  }, [key, isListed, isName, spaceKey, tripId, title, category, day, at]);

  const isAnswered = found !== null && found.key === key;
  return {
    places: isAnswered && found.places.length > 0 ? found.places : known,
    isLooking: key !== null && !isAnswered,
  };
}
