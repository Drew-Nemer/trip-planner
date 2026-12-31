"use client";

import { useEffect, useState } from "react";
import { freeOfNotice } from "@/components/kit/toast-place";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@/components/ui/popover";
import type { Person } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { BAG_TILE, Standing } from "./add-bag";
import { bagOwner } from "./bags";
import { artFor } from "./room/thing-art";
import { useTap } from "./room/use-tap";
import { type Asking, usePacking } from "./selection";

/**
 * What a tap does something with while the question stands: a bag on the page
 * is an answer too (see `StandingBag`), and another thing is asked about next.
 */
const GOES_ON = "button[data-bag], [data-thing], label:has([type=checkbox])";

const QUIET =
  "press h-11 flex-1 cursor-pointer rounded-[18px] text-[15px] font-semibold text-muted-foreground hover:bg-accent hover:text-foreground";

/**
 * How long taps go through the question to what lies under it. The next of
 * several quick ones is meant for a thing, and never for a bag.
 */
const GOES_THROUGH_MS = 500;

/** So many of the things asked about are drawn. The question has their number. */
const DRAWN = 6;

/**
 * "Which bag?", beside a thing that was ticked and could be in several. One
 * tap answers it, here or on the bag itself. A tap on another thing asks about
 * both, a second one on the same thing lets go of it, and a tap anywhere else
 * leaves them all as they were.
 */
export function WhichBag({ people }: { people: Person[] }) {
  const { asking } = usePacking();
  if (!asking) return null;
  // With another thing it stands in another place.
  const key = asking.items.map(({ id }) => id).join();
  return <Question key={key} asking={asking} people={people} />;
}

function Question({ asking, people }: { asking: Asking; people: Person[] }) {
  const { answer, edit, selecting } = usePacking();
  const tap = useTap();
  const [goesThrough, setGoesThrough] = useState(true);
  // What was packed just before may still be said, with its Undo.
  const [edges] = useState(() => freeOfNotice(10));
  useEffect(() => {
    const stop = setTimeout(() => setGoesThrough(false), GOES_THROUGH_MS);
    return () => clearTimeout(stop);
  }, []);
  const { items, among, beside } = asking;
  const only = items.length === 1 ? items[0] : null;
  const isMixed = among.some((bag) => bag.person_id !== among[0].person_id);
  const question = `Which bag for ${only ? only.name : `these ${items.length}`}?`;
  const goBack = () => {
    const { on } = beside;
    if (!(on instanceof HTMLElement) || !on.isConnected) return;
    on.focus({ preventScroll: true });
  };
  const say = (bagId: string | null) => {
    // From there the keyboard goes on to the next thing.
    goBack();
    tap(() => answer(bagId));
  };

  return (
    <Popover open onOpenChange={() => answer()}>
      <PopoverAnchor virtualRef={{ current: beside }} />
      <PopoverContent
        aria-label={question}
        sideOffset={8}
        collisionPadding={edges}
        // Tapping things in does not put a phone's keyboard away.
        data-adding
        data-goes-through={goesThrough ? "" : undefined}
        style={goesThrough ? { pointerEvents: "none" } : undefined}
        className="max-h-(--radix-popover-content-available-height) w-74 max-w-[calc(100vw-1.25rem)] overflow-y-auto rounded-[22px] p-3"
        onOpenAutoFocus={(event) => {
          if (document.documentElement.hasAttribute("data-keyboard")) {
            event.preventDefault();
          }
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (document.activeElement === document.body) goBack();
        }}
        onInteractOutside={(event) => {
          const { target } = event;
          if (!(target instanceof Element)) return;
          // A second tap on the thing puts the question away by itself.
          const goesOn =
            beside.on?.contains(target) ||
            (!selecting && target.closest(GOES_ON));
          if (goesOn) event.preventDefault();
        }}
      >
        {/* Named, for whoever looked away to the bed and back. */}
        <p
          className="line-clamp-2 pl-1 text-[15px] leading-5 font-bold wrap-anywhere"
          aria-hidden
        >
          {question}
        </p>
        {!only && (
          <div className="mt-1.5 flex gap-1.5 pl-1" aria-hidden>
            {items.slice(-DRAWN).map((item) => (
              <span key={item.id} className="grid h-9 w-9 shrink-0">
                {artFor(item).picture}
              </span>
            ))}
          </div>
        )}
        <ul className="mt-1.5 grid grid-cols-3 gap-1.5">
          {among.map((bag) => (
            <li key={bag.id} className="min-w-0">
              <button
                type="button"
                className={cn(BAG_TILE, "size-full px-1 pt-1.5 pb-1.5")}
                onClick={() => say(bag.id)}
              >
                <span className="mb-1.5 grid h-16 place-items-end justify-items-center">
                  <Standing bag={bag} carryOn={58} />
                </span>
                <span className="as-typed line-clamp-2 text-sm leading-[1.15] font-semibold text-balance break-words">
                  {bag.name}
                </span>
                {isMixed && (
                  <span className="as-typed block truncate text-xs leading-4 text-muted-foreground">
                    {bagOwner(bag, people) ?? "Shared"}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-1.5 flex gap-1.5">
          <button type="button" className={QUIET} onClick={() => say(null)}>
            No bag yet
          </button>
          {only && (
            // Whoever wants a thing gone taps it first, like any other thing.
            <button
              type="button"
              className={QUIET}
              onClick={() => {
                answer();
                edit(only.id);
              }}
            >
              Edit or delete
            </button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
