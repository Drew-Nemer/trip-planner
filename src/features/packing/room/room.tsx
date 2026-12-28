"use client";

import { type ReactNode, useState } from "react";
import type { OutfitLinks } from "@/features/outfits/queries";
import type { Person } from "@/lib/database.types";
import { looksWearing } from "../looks";
import { usePacking } from "../selection";
import { AllBags } from "./all-bags";
import { BagList } from "./bag-list";
import { EditItem } from "./edit-item";
import { OpenBag } from "./open-bag";
import { useRoom } from "./view-state";

/** The bag that is open, or all of them, in the way someone chose to look. */
export function PackingRoom({
  people,
  links,
  leftBehind,
  empty,
  offer,
  children,
}: {
  people: Person[];
  links: OutfitLinks;
  leftBehind: string[];
  /** What stands here while nothing is on the list. */
  empty: ReactNode;
  /** Something worth adding, said once above the things in no bag. */
  offer?: ReactNode;
  /** Goes under the things of the whole trip. */
  children?: ReactNode;
}) {
  const { items, bags, selecting } = usePacking();
  const { state } = useRoom();
  const [editing, setEditing] = useState<string | null>(null);
  const bag = bags.find((one) => one.id === state.bag) ?? null;
  const item = items.find((one) => one.id === editing);
  const asList = state.view !== "open" || selecting;

  return (
    <>
      {asList ? (
        <BagList
          bag={bag}
          people={people}
          links={links}
          leftBehind={new Set(leftBehind)}
          onEdit={setEditing}
          empty={empty}
        >
          {!bag && children}
        </BagList>
      ) : bag ? (
        <OpenBag
          key={bag.id}
          bag={bag}
          people={people}
          links={links}
          onEdit={setEditing}
        />
      ) : (
        <AllBags
          people={people}
          onEdit={setEditing}
          empty={empty}
          offer={offer}
        >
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
