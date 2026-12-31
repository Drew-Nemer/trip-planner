"use client";

import { type ReactNode, useEffect, useRef } from "react";
import type { OutfitLinks } from "@/features/outfits/queries";
import type { Person } from "@/lib/database.types";
import { besidesLooks, looksWearing } from "../looks";
import { usePacking } from "../selection";
import { useAdding } from "./adding";
import { AllBags } from "./all-bags";
import { BagList } from "./bag-list";
import { SeeWhatToBring } from "./nothing-yet";
import { OpenBag } from "./open-bag";
import { ThingPanel } from "./thing-panel";
import { useBegun, useCanPack } from "./use-begun";
import { useRoom } from "./view-state";

const NO_LOOKS: OutfitLinks = { outfits: [], items: [], activities: [] };
/** With fewer things than this that no look wears, the list has only begun. */
const BEGUN = 10;

/** The bag that is open, or all of them, in the way someone chose to look. */
export function PackingRoom({
  people,
  me,
  links,
  days,
  starts,
  leftBehind,
  empty,
  more,
  children,
}: {
  people: Person[];
  /** Whoever uses this phone, whose things come first. */
  me: string | null;
  links: OutfitLinks;
  /** The day each look is first worn. */
  days: Record<string, string>;
  /** The first day of the trip. */
  starts: string;
  leftBehind: string[];
  /** What stands here while nothing is on the list. */
  empty: ReactNode;
  /** What to add, under the line while nothing is typed. */
  more: ReactNode;
  /** Goes under the things of the whole trip. */
  children?: ReactNode;
}) {
  const { items, bags, leg, selecting, editing, edit } = usePacking();
  const { state } = useRoom();
  const hasBegun = useBegun(starts);
  const canPack = useCanPack(starts);
  const bag = bags.find((one) => one.id === state.bag) ?? null;
  const item = items.find((one) => one.id === editing);
  const typing = useAdding();
  // Deleted: the panel stays closed when Undo brings the thing back.
  useEffect(() => {
    if (editing && !item) edit(null);
  }, [editing, item, edit]);
  const asList = state.view !== "open" || selecting;
  const behind = new Set(leftBehind);
  // On the way home the dinners are over: everything goes back, look or not.
  const needed = leg === "home" ? NO_LOOKS : links;
  // Once they are there it is too late to ask what to bring.
  const ideas = leg !== "home" &&
    !hasBegun &&
    items.length > 0 &&
    besidesLooks(items, links).length < BEGUN && <SeeWhatToBring />;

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
          onEdit={edit}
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
          onEdit={edit}
          more={more}
        />
      ) : (
        <AllBags
          people={people}
          me={me}
          onEdit={edit}
          empty={empty}
          ideas={ideas}
          canAsk={leg !== "home" && canPack}
          more={more}
        >
          {children}
        </AllBags>
      )}
      {item && (
        <ThingPanel
          key={item.id}
          item={item}
          people={people}
          looks={looksWearing(item.id, links)}
          onClose={() => edit(null)}
        />
      )}
    </>
  );
}
