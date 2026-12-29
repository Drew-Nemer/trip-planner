"use client";

import { Plus } from "lucide-react";
import { type MouseEvent, useState, useTransition } from "react";
import { PANEL_TITLE, SmallPanel } from "@/components/kit/small-panel";
import { toast } from "@/components/kit/toast-store";
import { saved } from "@/components/save-failed";
import type { Bag, Person } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { bringBag, deleteBag, leaveBagBehind, makeBag } from "./actions";
import { BAG_KINDS, type BagKind, bagOwner, TO_CARRY } from "./bags";
import { BagPicture, standingHeight } from "./room/bag-picture";
import { usePacking } from "./selection";

const NAME =
  "line-clamp-2 text-sm leading-[1.15] font-semibold text-balance break-words";

/** "Add a bag" on the packing page: one of theirs, or a new one. */
export function AddBag({ people }: { people: Person[] }) {
  const { spaceKey, tripId, more } = usePacking();
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="chip press min-h-11 cursor-pointer"
        onClick={() => setOpen(true)}
      >
        <Plus className="size-4" aria-hidden />
        Add a bag
      </button>
      <SmallPanel
        label="Add a bag"
        title={<h2 className={PANEL_TITLE}>Add a bag</h2>}
        fact={
          <p className="text-[15px] leading-5 font-semibold text-muted-foreground">
            Tap one and it comes along
          </p>
        }
        isOpen={isOpen}
        onClose={() => setOpen(false)}
      >
        <BagChoices
          spaceKey={spaceKey}
          trip={{ id: tripId, more }}
          people={people}
        />
      </SmallPanel>
    </>
  );
}

/**
 * Every bag that could come along, as it looks: the household's own first,
 * then the kinds for a new one. A tap adds it and closes the panel. Its name,
 * color and owner can be changed later, by tapping the bag.
 */
export function BagChoices({
  spaceKey,
  trip,
  people = [],
}: {
  spaceKey: string;
  /** Where it comes along, and the household's bags that don't yet. */
  trip?: { id: string; more: Bag[] };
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
        toast(trip ? `${name} is coming` : `${name} added`, {
          action: { label: "Undo", onClick: () => saved(undo) },
        });
      });
    });

  return (
    <>
      {trip && trip.more.length > 0 && (
        <>
          <ul className="mt-3 grid grid-cols-3 gap-x-1.5 gap-y-2">
            {trip.more.map((bag) => (
              <li key={bag.id} className="min-w-0">
                <button
                  type="button"
                  className="press w-full cursor-pointer text-center disabled:opacity-50"
                  disabled={isPending}
                  onClick={(event) =>
                    add(event, async () => {
                      await bringBag(spaceKey, trip.id, bag.id);
                      return {
                        name: bag.name,
                        undo: () => leaveBagBehind(spaceKey, trip.id, bag.id),
                      };
                    })
                  }
                >
                  <span className="mb-1.5 grid h-24 place-items-center rounded-[18px] bg-white/80">
                    <Standing bag={bag} carryOn={78} />
                  </span>
                  <span className={cn(NAME, "as-typed")}>{bag.name}</span>
                  {people.length > 1 && (
                    <span className="as-typed block truncate text-xs leading-4 text-muted-foreground">
                      {bagOwner(bag, people) ?? "Shared"}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
          <h3 className="mt-3.5 pl-1.5 text-[15px] font-bold">A new one</h3>
        </>
      )}
      <Kinds
        kinds={TO_CARRY}
        disabled={isPending}
        onPick={(kind, event) =>
          add(event, async () => {
            const bag = await makeBag(spaceKey, trip?.id ?? null, kind);
            return { name: bag.name, undo: () => deleteBag(spaceKey, bag.id) };
          })
        }
      />
    </>
  );
}

/** Kinds of bag to choose from, each drawn. */
export function Kinds({
  kinds,
  chosen,
  disabled,
  onPick,
}: {
  kinds: readonly BagKind[];
  chosen?: BagKind;
  disabled?: boolean;
  onPick: (kind: BagKind, event: MouseEvent<HTMLElement>) => void;
}) {
  return (
    <ul className="mt-1 grid grid-cols-4 gap-1">
      {kinds.map((kind) => (
        <li key={kind} className="min-w-0">
          <button
            type="button"
            className={cn(BAG_TILE, "w-full pt-1.5 pb-1 text-center")}
            aria-pressed={chosen && kind === chosen}
            disabled={disabled}
            onClick={(event) => onPick(kind, event)}
          >
            <span className="mb-1 grid h-19 place-items-end justify-items-center">
              <Standing bag={{ kind, color: null }} carryOn={68} />
            </span>
            <span className={cn(NAME, "min-h-7.5 text-[13px] tracking-tight")}>
              {BAG_KINDS[kind].label}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Something to choose, outlined in ink once it is chosen. */
export const BAG_TILE =
  "press cursor-pointer rounded-[18px] disabled:opacity-50 aria-pressed:bg-white aria-pressed:outline-[2.5px] aria-pressed:outline-foreground";

/** A bag with a shadow under it, as large as it is beside a carry-on. */
export function Standing({
  bag,
  carryOn,
}: {
  bag: Pick<Bag, "kind" | "color">;
  carryOn: number;
}) {
  return (
    <BagPicture
      bag={bag}
      height={standingHeight(bag.kind, carryOn)}
      className="drop-shadow-[0_5px_4px_rgb(34_58_74/0.28)]"
    />
  );
}
