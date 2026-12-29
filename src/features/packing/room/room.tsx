"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import type { OutfitLinks } from "@/features/outfits/queries";
import type { Person } from "@/lib/database.types";
import { looksWearing } from "../looks";
import { usePacking } from "../selection";
import { useAdding } from "./adding";
import { AllBags } from "./all-bags";
import { BagList } from "./bag-list";
import { EditItem } from "./edit-item";
import { OpenBag } from "./open-bag";
import { useRoom } from "./view-state";

const NO_LOOKS: OutfitLinks = { outfits: [], items: [], activities: [] };

/** The bag that is open, or all of them, in the way someone chose to look. */
export function PackingRoom({
  people,
  links,
  days,
  leftBehind,
  empty,
  more,
  children,
}: {
  people: Person[];
  links: OutfitLinks;
  /** The day each look is first worn. */
  days: Record<string, string>;
  leftBehind: string[];
  /** What stands here while nothing is on the list. */
  empty: ReactNode;
  /** What to add, under the line while nothing is typed. */
  more: ReactNode;
  /** Goes under the things of the whole trip. */
  children?: ReactNode;
}) {
  const { items, bags, leg, selecting } = usePacking();
  const { state } = useRoom();
  const [editing, setEditing] = useState<string | null>(null);
  const bag = bags.find((one) => one.id === state.bag) ?? null;
  const item = items.find((one) => one.id === editing);
  const typing = useAdding();
  // Deleted: the panel stays closed when Undo brings the thing back.
  if (editing && !item) setEditing(null);
  const asList = state.view !== "open" || selecting;
  const behind = new Set(leftBehind);
  // On the way home the dinners are over: everything goes back, look or not.
  const needed = leg === "home" ? NO_LOOKS : links;

  // What was tapped to open a bag or a pile is gone with the view it was in.
  // Someone with a keyboard goes on from here, not from the top of the page.
  const start = useRef<HTMLParagraphElement>(null);
  const place = [asList, bag?.id, state.pile].join();
  const shown = useRef(place);
  useEffect(() => {
    if (shown.current === place) return;
    shown.current = place;
    if (document.activeElement === document.body) {
      start.current?.focus({ preventScroll: true });
    }
  }, [place]);

  return (
    <>
      <p ref={start} tabIndex={-1} className="sr-only">
        {bag?.name ?? "All bags"}
      </p>
      {asList ? (
        <BagList
          bag={bag}
          people={people}
          links={needed}
          days={days}
          typing={typing}
          leftBehind={behind}
          onEdit={setEditing}
          empty={empty}
          more={more}
        >
          {!bag && children}
        </BagList>
      ) : bag ? (
        <OpenBag
          key={bag.id}
          bag={bag}
          people={people}
          links={needed}
          days={days}
          typing={typing}
          leftBehind={behind}
          onEdit={setEditing}
          more={more}
        />
      ) : (
        <AllBags people={people} onEdit={setEditing} empty={empty} more={more}>
          {children}
        </AllBags>
      )}
      {item && (
        <EditItem
          key={item.id}
          item={item}
          people={people}
          looks={looksWearing(item.id, links)}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
