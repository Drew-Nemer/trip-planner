"use client";

import {
  BedDouble,
  Check,
  House,
  type LucideIcon,
  MapPin,
  Search,
} from "lucide-react";
import Image from "next/image";
import { useRef, useState } from "react";
import { planObject } from "@/features/plan-panel/track";
import type { Point } from "@/features/travel/distance";
import type { FoundPlace, FoundPlaces } from "./find-actions";
import type { KnownPlace, PlaceChoice, PlacedPlan } from "./known";
import { mapLinkIn } from "./map-link";
import {
  addressOf,
  isAt,
  type PlaceValue,
  placeMeant,
  placesFor,
} from "./picking";
import type { SuggestedPlace } from "./suggest";

export type PickedPlace = {
  choice: PlaceChoice;
  /** What the field says for it. */
  says: string;
  /** Where the map has it, when it was looked up. */
  point?: Point;
};

/** Looks words up on the map. Null when it could not be asked. */
export type FindPlaces = (words: string) => Promise<FoundPlaces | null>;

const ICONS = { stay: BedDouble, home: House, used: MapPin };

const asPicked = ({ name, choice }: KnownPlace): PickedPlace => ({
  choice,
  says: choice.location ?? name,
});

const asFound = (place: FoundPlace): PickedPlace => {
  const location = addressOf(place);
  return {
    choice: { goes_to: null, location },
    says: location,
    point: place.point ?? undefined,
  };
};

/**
 * Everything around a field where a place is typed: the places a tap picks,
 * and looking a new one up. The field itself stays with whoever uses this.
 *
 * The map is asked on Enter, on the button, and once for a pasted map link.
 * It forbids asking for every letter.
 */
export function usePlaces({
  places,
  suggested = [],
  value,
  find,
  onPick,
  onNothing,
}: {
  /** From `knownPlaces`. */
  places: KnownPlace[];
  /** Where it may well be, first in the list until something is typed. */
  suggested?: SuggestedPlace[];
  value: PlaceValue;
  find: FindPlaces;
  onPick: (place: PickedPlace) => void;
  /** Nothing was found to pick from, so the words stand as they are. */
  onNothing: () => void;
}) {
  const [typed, setTyped] = useState("");
  const [asked, setAsked] = useState<{
    words: string;
    /** Not there yet while it looks. */
    found?: FoundPlaces | null;
  } | null>(null);
  const last = useRef<{ words: string; answer: ReturnType<FindPlaces> }>(null);

  /** Asks the map, and only once for the same words. */
  const ask = async (words: string) => {
    if (last.current?.words !== words) {
      last.current = { words, answer: find(words).catch(() => null) };
    }
    const mine = last.current;
    setAsked({ words });
    const found = await mine.answer;
    // It may work the next time.
    if (!found && last.current === mine) last.current = null;
    setAsked((now) => (now?.words === words ? { words, found } : now));
    return found;
  };

  const pick = (place: PickedPlace) => {
    setTyped("");
    setAsked(null);
    onPick(place);
  };

  const look = async (words: string) => {
    const found = await ask(words);
    if (found?.isSure && found.matches[0]) pick(asFound(found.matches[0]));
    else if (!found?.matches.length && !mapLinkIn(words)) onNothing();
  };

  /**
   * What typed words come down to when nothing was picked for them. Null for
   * a link without a place in it.
   */
  const settle = async (words: string): Promise<PickedPlace | null> => {
    const meant = placeMeant(words, places);
    if (meant) return asPicked(meant);
    if (mapLinkIn(words)) {
      const found = await ask(words.trim());
      if (found) return found.matches[0] ? asFound(found.matches[0]) : null;
    }
    return { choice: { goes_to: null, location: words }, says: words };
  };

  const words = typed.trim();
  const isAsked = asked !== null && asked.words === words;
  const isNew =
    words.length > 2 && words !== value.location && !placeMeant(words, places);

  const likely = words ? [] : suggested;
  const isLikely = ({ choice }: KnownPlace) =>
    likely.some(
      ({ pick: { choice: one } }) =>
        one.goes_to === choice.goes_to && one.location === choice.location,
    );

  const rows = (
    <div>
      <ul>
        {likely.map(({ name, detail, plan, pick: place }) => (
          <PlaceRow
            key={`${name} ${place.says}`}
            icon={place.choice.goes_to ? ICONS[place.choice.goes_to] : MapPin}
            plan={plan}
            name={name}
            detail={detail}
            onPick={() => pick(place)}
          />
        ))}
        {placesFor(
          words,
          places.filter((one) => !isLikely(one)),
        ).map((place) => (
          <PlaceRow
            key={`${place.kind} ${place.choice.location}`}
            icon={ICONS[place.kind]}
            plan={place.plan}
            name={place.name}
            detail={place.detail}
            isPicked={isAt(place, value)}
            onPick={() => pick(asPicked(place))}
          />
        ))}
        {isAsked &&
          asked.found?.matches.map((match) => (
            <PlaceRow
              key={`${match.name} ${match.address}`}
              icon={MapPin}
              name={match.name}
              detail={match.address === match.name ? null : match.address}
              onPick={() => pick(asFound(match))}
            />
          ))}
        {isNew && !isAsked && !mapLinkIn(words) && (
          <FindOnMap words={words} onFind={() => look(words)} />
        )}
      </ul>
      <output className="block text-[15px] font-semibold text-muted-foreground not-empty:pt-2">
        {isAsked && saidOf(asked.found, mapLinkIn(words) !== null)}
      </output>
    </div>
  );

  return {
    rows,
    settle,
    /** Something is typed that isn't the plan's place yet. */
    isTyping: words !== "",
    type: (text: string) => {
      setTyped(text);
      // A link is pasted whole, so there is nothing more to wait for.
      if (mapLinkIn(text)) void look(text.trim());
    },
    /** On Enter. False when the words need no looking up. */
    enter: (text: string) => {
      const said = text.trim();
      if (!said || said === value.location || placeMeant(said, places)) {
        return false;
      }
      void look(said);
      return true;
    },
  };
}

function saidOf(
  found: FoundPlaces | null | undefined,
  isLink: boolean,
): string | null {
  if (found === undefined) return "Looking on the map…";
  if (found === null) {
    return isLink
      ? "The link can’t be opened now. The name or the address works too."
      : "The map can’t be reached now. It’s kept as you typed it.";
  }
  if (found.matches.length > 0) return null;
  return isLink
    ? "That link has no place in it. The name or the address works too."
    : "Not found on the map. The street and the town usually help.";
}

/** The row that looks words up on the map. */
export function FindOnMap({
  words,
  onFind,
}: {
  words: string;
  onFind: () => void;
}) {
  return (
    <PlaceRow
      icon={Search}
      name={`Find “${words}” on the map`}
      onPick={onFind}
    />
  );
}

function PlaceRow({
  icon: Icon,
  plan,
  name,
  detail,
  isPicked = false,
  onPick,
}: {
  icon: LucideIcon;
  /** What is at a place of the trip, drawn instead of the icon. */
  plan?: PlacedPlan;
  name: string;
  detail?: string | null;
  isPicked?: boolean;
  onPick: () => void;
}) {
  return (
    <li className="border-t border-[#111114]/10 first:border-t-0">
      <button
        type="button"
        aria-pressed={isPicked}
        className="flex min-h-14 w-full cursor-pointer items-center gap-2.5 py-1.5 text-left"
        // The words typed so far aren't the place, so they aren't saved.
        onMouseDown={(event) => event.preventDefault()}
        onClick={onPick}
      >
        <span className="grid size-9 shrink-0 place-items-center">
          {plan ? (
            <Image
              src={planObject(plan)}
              alt=""
              unoptimized
              className="size-9 object-contain"
            />
          ) : (
            <Icon
              className="size-[23px] text-[#302c7c]"
              strokeWidth={2}
              aria-hidden
            />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="as-typed line-clamp-2 text-[16.5px] leading-[21px] font-bold break-words">
            {name}
          </span>
          {detail && (
            <span className="as-typed block truncate text-[13.5px] leading-[18px] font-semibold text-muted-foreground">
              {detail}
            </span>
          )}
        </span>
        {isPicked && (
          <Check
            className="size-[21px] shrink-0 text-[#302c7c]"
            strokeWidth={2.8}
            aria-hidden
          />
        )}
      </button>
    </li>
  );
}
