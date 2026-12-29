"use client";

import { X } from "lucide-react";
import { useOptimistic, useTransition } from "react";
import { saved } from "@/components/save-failed";
import { deletePackingItem, moveItems } from "@/features/packing/actions";
import { detailsOf } from "@/features/packing/details";
import { artFor } from "@/features/packing/room/thing-art";
import { giveTo } from "./actions";
import type { CheckedThing } from "./check";
import { Chips } from "./chips";
import { forName } from "./words";

export type BagToPutIn = { id: string; name: string };

/**
 * Something that was just added, with who it is for and the bag it is in
 * already, if it is a gift. Nothing has to be answered.
 */
export function AddedRow({
  spaceKey,
  tripId,
  thing: { item },
  isNew,
  isOpen,
  whoFor,
  bags,
  onOpen,
  onAnswer,
}: {
  spaceKey: string;
  tripId: string;
  thing: CheckedThing;
  /** It wasn't on the packing list before. */
  isNew: boolean;
  isOpen: boolean;
  whoFor: string[];
  bags: BagToPutIn[];
  onOpen: () => void;
  onAnswer: (as: "in" | "out") => void;
}) {
  const [, startTransition] = useTransition();
  const [{ whom, bagId, isGone }, show] = useOptimistic(
    { whom: detailsOf(item).for, bagId: item.bag_id, isGone: false },
    (now, change: { whom?: string; bagId?: string | null; isGone?: true }) => ({
      ...now,
      ...change,
    }),
  );
  if (isGone) return null;

  const isGift = item.home_only;
  const bag = bags.find(({ id }) => id === bagId);
  const small = isNew
    ? [whom && forName(whom), isGift && bag && `in ${bag.name}`]
        .filter(Boolean)
        .join(", ")
    : "was on the list already";
  const people =
    whom && !whoFor.includes(whom) ? [whom, ...whoFor].slice(0, -1) : whoFor;

  const say = (change: Parameters<typeof show>[0], save: () => Promise<void>) =>
    startTransition(async () => {
      show(change);
      await saved(save);
    });

  const words = (
    <>
      <span className="size-9 shrink-0 [&>*]:size-full" aria-hidden>
        {artFor(item).picture}
      </span>
      <span className="min-w-0 flex-1">
        <span className="as-typed block truncate font-semibold">
          {item.name}
        </span>
        {small && (
          <span className="block truncate text-sm text-muted-foreground">
            {small}
          </span>
        )}
      </span>
    </>
  );
  const row = "flex min-h-14 min-w-0 flex-1 items-center gap-3 px-1 text-left";

  return (
    <li>
      <div className="flex items-center">
        {isGift ? (
          <button
            type="button"
            aria-expanded={isOpen}
            className={`${row} cursor-pointer`}
            onClick={onOpen}
          >
            {words}
          </button>
        ) : (
          <div className={row}>{words}</div>
        )}
        {isNew && (
          <button
            type="button"
            aria-label={`Take ${item.name} off again`}
            className="grid size-11 shrink-0 cursor-pointer place-items-center text-muted-foreground"
            onClick={() =>
              say({ isGone: true }, async () => {
                await deletePackingItem(spaceKey, item.id);
              })
            }
          >
            <X className="size-4.5" aria-hidden />
          </button>
        )}
      </div>
      {isGift && isOpen && (
        <div className="space-y-3 px-1 pb-3">
          <Chips
            label="Who it’s for"
            choices={people.map((name) => ({ key: name, name }))}
            chosen={whom ?? null}
            onChoose={(name) =>
              say({ whom: name ?? undefined }, () =>
                giveTo(spaceKey, item.id, name),
              )
            }
          />
          <Chips
            label="In a bag already?"
            choices={bags.map(({ id, name }) => ({ key: id, name }))}
            chosen={bagId}
            onChoose={(id) => {
              onAnswer(id ? "in" : "out");
              say({ bagId: id }, () =>
                moveItems(spaceKey, tripId, [item.id], {
                  bagId: id,
                  newBag: null,
                  pocket: null,
                }),
              );
            }}
          />
        </div>
      )}
    </li>
  );
}
