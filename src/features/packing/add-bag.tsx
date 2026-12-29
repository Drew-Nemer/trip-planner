"use client";

import { Plus } from "lucide-react";
import { type MouseEvent, type ReactNode, useTransition } from "react";
import { toast } from "@/components/kit/toast-store";
import { saved } from "@/components/save-failed";
import { Sheet } from "@/components/sheet";
import type { Bag, Person } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { addBagOfKind, bringBag, deleteBag, leaveBagBehind } from "./actions";
import { BAG_KIND_VALUES, BAG_KINDS, type BagKind, bagOwner } from "./bags";
import { BagPicture, standingHeight } from "./room/bag-picture";
import { usePacking } from "./selection";

const TILE =
  "press flex w-full cursor-pointer flex-col items-center gap-1.5 rounded-2xl pt-2 pb-1 text-center disabled:cursor-default disabled:opacity-50";
const NAME = "as-typed w-full truncate px-0.5 text-sm leading-5 font-semibold";

/** "Add a bag" on the packing page: one of hers, or a new one. */
export function AddBag({ people }: { people: Person[] }) {
  const { spaceKey, tripId, more } = usePacking();
  return (
    <Sheet
      title="Add a bag"
      below="Tap one and it comes along"
      triggerClassName="chip press min-h-11 cursor-pointer"
      trigger={
        <>
          <Plus className="size-4" aria-hidden />
          Add a bag
        </>
      }
    >
      <BagChoices
        spaceKey={spaceKey}
        tripId={tripId}
        saved={more}
        people={people}
      />
    </Sheet>
  );
}

/**
 * Every bag that could come along, as it looks: the household's own first,
 * then the kinds for a new one. A tap adds it and closes the panel. Its name,
 * color and owner can be changed later, by tapping the bag.
 */
export function BagChoices({
  spaceKey,
  tripId = null,
  saved: own = [],
  people = [],
}: {
  spaceKey: string;
  /** The trip it comes along on. Without one it is only kept. */
  tripId?: string | null;
  /** The household's bags that are not coming yet. */
  saved?: Bag[];
  people?: Person[];
}) {
  const [isPending, startTransition] = useTransition();

  /** Does it, closes the panel, says so and offers to undo it. */
  const add = (
    { currentTarget }: MouseEvent<HTMLElement>,
    save: () => Promise<{ name: string; undo: () => Promise<unknown> }>,
  ) =>
    startTransition(async () => {
      await saved(async () => {
        const { name, undo } = await save();
        currentTarget.closest("dialog")?.close();
        toast(tripId ? `${name} is coming` : `${name} added`, {
          action: { label: "Undo", onClick: () => saved(undo) },
        });
      });
    });

  return (
    <>
      {tripId && own.length > 0 && (
        <>
          <ul className="grid grid-cols-3 gap-x-1.5 gap-y-2">
            {own.map((bag) => (
              <li key={bag.id} className="min-w-0">
                <button
                  type="button"
                  className="press w-full cursor-pointer text-center disabled:opacity-50"
                  disabled={isPending}
                  onClick={(event) =>
                    add(event, async () => {
                      await bringBag(spaceKey, tripId, bag.id);
                      return {
                        name: bag.name,
                        undo: () => leaveBagBehind(spaceKey, tripId, bag.id),
                      };
                    })
                  }
                >
                  <span className="mb-1.5 grid h-24 place-items-center rounded-[18px] bg-white/80">
                    <Standing bag={bag} carryOn={78} />
                  </span>
                  <span className={cn(NAME, "block")}>{bag.name}</span>
                  {people.length > 1 && (
                    <span className="as-typed block truncate text-xs leading-4 text-muted-foreground">
                      {bagOwner(bag, people) ?? "Shared"}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
          <h3 className="mt-4 mb-1 text-[15px] font-bold">A new one</h3>
        </>
      )}
      <Kinds
        disabled={isPending}
        onPick={(kind, event) =>
          add(event, async () => {
            const bag = await addBagOfKind(spaceKey, kind, tripId);
            return { name: bag.name, undo: () => deleteBag(spaceKey, bag.id) };
          })
        }
      />
    </>
  );
}

/** The kinds of bag to choose from, each drawn. "Something else" is no choice. */
export function Kinds({
  chosen,
  disabled,
  onPick,
}: {
  chosen?: BagKind;
  disabled?: boolean;
  onPick: (kind: BagKind, event: MouseEvent<HTMLElement>) => void;
}) {
  return (
    <ul className="-mx-1 grid grid-cols-4 gap-x-1 gap-y-1">
      {BAG_KIND_VALUES.filter((kind) => kind !== "other").map((kind) => (
        <li key={kind} className="min-w-0">
          <button
            type="button"
            className={cn(
              TILE,
              kind === chosen && "bg-white outline-2 outline-foreground",
            )}
            aria-pressed={chosen && kind === chosen}
            disabled={disabled}
            onClick={(event) => onPick(kind, event)}
          >
            <span className="flex h-19 items-end">
              <Standing bag={{ kind, color: null }} carryOn={68} />
            </span>
            <span className={cn(NAME, "text-[13px]")}>
              {BAG_KINDS[kind].label}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** A bag with a shadow under it, as large as it is beside a carry-on. */
export function Standing({
  bag,
  carryOn,
}: {
  bag: Pick<Bag, "kind" | "color">;
  carryOn: number;
}): ReactNode {
  return (
    <BagPicture
      bag={bag}
      height={standingHeight(bag.kind, carryOn)}
      className="drop-shadow-[0_5px_4px_rgb(34_58_74/0.28)]"
    />
  );
}
