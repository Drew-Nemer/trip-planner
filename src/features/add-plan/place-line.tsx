"use client";

import { MapPin } from "lucide-react";
import { useCallback, useEffect, useRef } from "react";
import { PANEL_TITLE } from "@/components/kit/small-panel";
import { findPlaces } from "@/features/places/find-actions";
import type { KnownPlace } from "@/features/places/known";
import type { PlaceValue } from "@/features/places/picking";
import type { SuggestedPlace } from "@/features/places/suggest";
import {
  FindOnMap,
  type PickedPlace,
  usePlaces,
} from "@/features/places/use-places";
import styles from "./add-panel.module.css";

const oneLine = (text: string) => text.trim().replace(/\s*\n\s*/g, ", ");

/**
 * Asks where the plan is, in place of the line it was typed in: the places
 * that are known, one tap each, and a new one by its name, address or link.
 */
export function PlaceLine({
  spaceKey,
  tripId,
  day,
  name,
  places,
  value,
  says,
  text,
  nearby,
  isLooking,
  toFind,
  onType,
  onPick,
  onBack,
}: {
  spaceKey: string;
  tripId: string;
  /** The day to look around the stay of. */
  day: string;
  /** Of the plan it is for. */
  name: string;
  places: KnownPlace[];
  /** Where it is now. */
  value: PlaceValue;
  /** What the place it is now is called. */
  says: string;
  /** What stands in the field. What is typed there outlives a closed panel. */
  text: string;
  /** Where it may well be. */
  nearby: SuggestedPlace[];
  /** More of those are on their way. */
  isLooking: boolean;
  /** What to look for on the map without typing it again. */
  toFind: string | null;
  onType: (text: string) => void;
  /** Null when it was emptied. */
  onPick: (place: PickedPlace | null) => void;
  onBack: () => void;
}) {
  const field = useRef<HTMLInputElement>(null);
  /** The words the map was asked for. Asked again, they stay as typed. */
  const looked = useRef<string | null>(null);
  const find = useCallback(
    (words: string) => findPlaces(spaceKey, tripId, day, words),
    [spaceKey, tripId, day],
  );
  const { rows, settle, isTyping, type, enter } = usePlaces({
    places,
    suggested: nearby,
    value,
    find,
    onPick,
    onNothing: () => {},
  });

  // Also for a link that was pasted into the plan's own line.
  const start = useRef(() => {
    field.current?.focus();
    field.current?.select();
    if (text !== says) type(text);
  });
  useEffect(() => start.current(), []);

  const back = () => {
    if (!isTyping) onType("");
    onBack();
  };
  const done = async () => {
    const words = text.trim();
    if (!words && says) return onPick(null);
    if (!isTyping) return back();
    const place = await settle(words);
    if (place) onPick(place);
  };
  const look = (words: string) => {
    if (words === looked.current || !enter(words)) return void done();
    looked.current = words;
  };

  return (
    <>
      <h2 className={`${PANEL_TITLE} px-1`}>Where?</h2>
      <form
        className={styles.line}
        onSubmit={(event) => {
          event.preventDefault();
          look(text.trim());
        }}
      >
        <MapPin aria-hidden="true" className="mx-1.5 size-6 shrink-0" />
        <input
          ref={field}
          value={text}
          aria-label={`Where is ${name}?`}
          placeholder="Name, address or link"
          autoComplete="off"
          enterKeyHint="search"
          // Links are long.
          maxLength={1000}
          className="as-typed h-11 min-w-0 flex-1 bg-transparent text-[1.0625rem] font-bold outline-0 placeholder:font-medium placeholder:text-muted-foreground"
          onChange={(event) => {
            onType(event.target.value);
            type(event.target.value);
          }}
          onPaste={(event) => {
            const raw = event.clipboardData.getData("text");
            if (!/\n/.test(raw.trim())) return;
            // An address is often copied in two lines.
            event.preventDefault();
            const { currentTarget: input } = event;
            const [from, to] = [input.selectionStart, input.selectionEnd];
            const words = `${text.slice(0, from ?? 0)}${oneLine(raw)}${text.slice(to ?? 0)}`;
            onType(words);
            type(words);
          }}
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            // Back to the plan, and not out of the panel.
            event.preventDefault();
            event.stopPropagation();
            back();
          }}
        />
        <button
          type="button"
          className={styles.add}
          onClick={() => void done()}
        >
          Done
        </button>
      </form>
      <div className="px-1">
        {toFind && !isTyping && nearby.length === 0 && !isLooking && (
          <ul>
            <FindOnMap
              words={toFind}
              onFind={() => {
                onType(toFind);
                type(toFind);
                looked.current = toFind;
                enter(toFind);
              }}
            />
          </ul>
        )}
        {rows}
        {!isTyping && isLooking && (
          <p className="py-2 text-[15px] font-semibold text-muted-foreground">
            Looking for places nearby…
          </p>
        )}
      </div>
    </>
  );
}
