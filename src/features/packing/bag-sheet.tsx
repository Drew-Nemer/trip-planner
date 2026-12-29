"use client";

import { Check, Pencil, Plus } from "lucide-react";
import { type ReactNode, useState } from "react";
import { ActionForm } from "@/components/action-form";
import { ConfirmButton } from "@/components/confirm-button";
import { Field } from "@/components/field";
import { Sheet } from "@/components/sheet";
import type { Bag, Person } from "@/lib/database.types";
import {
  bringBag,
  createBag,
  deleteBag,
  leaveBagBehind,
  putBagIn,
  restoreItems,
  updateBag,
} from "./actions";
import {
  BAG_COLOR_VALUES,
  BAG_COLORS,
  BAG_KIND_VALUES,
  BAG_KINDS,
  type BagKind,
  type BagOnTrip,
  bagHex,
  bagKind,
  bagOwner,
  guessBagKind,
  insideOf,
  isOrganizer,
  readKind,
  standing,
} from "./bags";
import { placeOf, usePacking } from "./selection";

/** A bag's picture: its kind, drawn in its own colour. */
export function BagIcon({
  bag,
  className = "size-[18px]",
}: {
  bag: Pick<Bag, "kind" | "color">;
  className?: string;
}) {
  const Icon = bagKind(bag).icon;
  return (
    <Icon
      className={`shrink-0 ${className}`}
      style={{ color: bagHex(bag) }}
      aria-hidden
    />
  );
}

/**
 * What a bag is: its name, kind, colour, owner and pockets. Naming a new bag
 * "Backpack" picks the kind, and the kind suggests the pockets, until either
 * is set by hand.
 */
export function BagFields({ bag, people }: { bag?: Bag; people: Person[] }) {
  const [kind, setKind] = useState<BagKind>(
    bag ? readKind(bag.kind) : "suitcase",
  );
  const [color, setColor] = useState(bag?.color ?? "");
  const [pockets, setPockets] = useState(
    (bag?.pockets ?? BAG_KINDS.suitcase.pockets).join(", "),
  );
  // On a new bag the name and kind fill in what was not chosen by hand.
  const [guessKind, setGuessKind] = useState(!bag);
  const [guessPockets, setGuessPockets] = useState(!bag);

  function pickKind(next: BagKind) {
    setKind(next);
    if (guessPockets) setPockets(BAG_KINDS[next].pockets.join(", "));
  }

  return (
    <>
      <Field label="Name">
        <input
          name="name"
          className="input as-typed"
          required
          maxLength={40}
          defaultValue={bag?.name}
          placeholder="Carry-on, blue backpack…"
          onChange={(event) => {
            if (guessKind && event.target.value.trim()) {
              pickKind(guessBagKind(event.target.value));
            }
          }}
        />
      </Field>
      <fieldset>
        <legend className="field-label">Kind</legend>
        <input type="hidden" name="kind" value={kind} />
        <div className="mt-1.5 flex flex-wrap gap-2">
          {BAG_KIND_VALUES.map((value) => {
            const Icon = BAG_KINDS[value].icon;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={kind === value}
                className={`chip cursor-pointer ${kind === value ? "chip-on" : ""}`}
                onClick={() => {
                  setGuessKind(false);
                  pickKind(value);
                }}
              >
                <Icon className="size-4" aria-hidden />
                {BAG_KINDS[value].label}
              </button>
            );
          })}
        </div>
      </fieldset>
      <fieldset>
        <legend className="field-label">Color</legend>
        <input type="hidden" name="color" value={color} />
        <div className="mt-1.5 flex flex-wrap items-center gap-1">
          <button
            type="button"
            aria-pressed={color === ""}
            className={`chip cursor-pointer ${color === "" ? "chip-on" : ""}`}
            onClick={() => setColor("")}
          >
            Plain
          </button>
          {BAG_COLOR_VALUES.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={color === value}
              aria-label={BAG_COLORS[value].label}
              title={BAG_COLORS[value].label}
              className="grid size-11 cursor-pointer place-items-center rounded-full"
              onClick={() => setColor(value)}
            >
              <span
                className={`grid size-7 place-items-center rounded-full text-white ${color === value ? "ring-2 ring-foreground ring-offset-2 ring-offset-background" : ""}`}
                style={{ backgroundColor: BAG_COLORS[value].hex }}
              >
                {color === value && (
                  <Check className="size-4" strokeWidth={3} aria-hidden />
                )}
              </span>
            </button>
          ))}
        </div>
      </fieldset>
      <Field label="Whose">
        <select
          name="person_id"
          className="input"
          defaultValue={bag?.person_id ?? ""}
        >
          <option value="">Shared</option>
          {people.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Pockets" hint="optional, with commas between">
        <input
          name="pockets"
          className="input as-typed"
          maxLength={600}
          value={pockets}
          placeholder="Lid, front pocket, shoe bag"
          onChange={(event) => {
            setGuessPockets(false);
            setPockets(event.target.value);
          }}
        />
      </Field>
    </>
  );
}

/**
 * "Add a bag": bring one that is already saved with a single tap, or make a
 * new one. A new bag is saved to the household, ready for the next trip.
 */
export function AddBag({ people }: { people: Person[] }) {
  const { spaceKey, tripId, more, run, say } = usePacking();
  return (
    <Sheet
      title="Add a bag"
      triggerClassName="chip press min-h-11 cursor-pointer"
      trigger={
        <>
          <Plus className="size-4" aria-hidden />
          Add a bag
        </>
      }
    >
      {more.length > 0 && (
        <div className="mb-5 border-b border-border pb-5">
          <p className="field-label">Your saved bags</p>
          <ul className="mt-1.5 flex flex-wrap gap-2">
            {more.map((bag) => {
              const owner = bagOwner(bag, people);
              return (
                <li key={bag.id}>
                  <button
                    type="button"
                    className="chip press cursor-pointer"
                    onClick={(event) => {
                      run(
                        `${bag.name} is coming`,
                        () => bringBag(spaceKey, tripId, bag.id),
                        () => leaveBagBehind(spaceKey, tripId, bag.id),
                      );
                      event.currentTarget.closest("dialog")?.close();
                    }}
                  >
                    <BagIcon bag={bag} className="size-4" />
                    <span className="as-typed">{bag.name}</span>
                    {owner && (
                      <span className="text-muted-foreground">· {owner}</span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <ActionForm
        action={async (form) => {
          const made = await createBag(spaceKey, tripId, form);
          if (made.ok) say(`${form.get("name")} is coming`);
          return made;
        }}
        submitLabel="Add bag"
        className="space-y-4"
      >
        {more.length > 0 && <p className="field-label">Or a new bag</p>}
        <BagFields people={people} />
      </ActionForm>
    </Sheet>
  );
}

const PENCIL =
  "-my-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-foreground/5 hover:text-foreground";

/**
 * Change a bag, leave it home, or delete it: a pencil on its heading, or
 * whatever else is given to tap.
 */
export function EditBag({
  bag,
  people,
  className = PENCIL,
  children = <Pencil className="size-4" aria-hidden />,
  onGone,
}: {
  bag: BagOnTrip;
  people: Person[];
  className?: string;
  children?: ReactNode;
  /** Once it is not coming any more. */
  onGone?: () => void;
}) {
  const { spaceKey, tripId, leg, items, bags, run } = usePacking();
  const inside = items.filter((item) => item.bag_id === bag.id);
  const small = insideOf(bags, bag.id).map(({ id }) => id);
  const around = bags.find((one) => one.id === bag.inside);
  return (
    <Sheet
      title="Edit bag"
      triggerLabel={`Edit ${bag.name}`}
      triggerClassName={className}
      trigger={children}
    >
      <ActionForm
        action={updateBag.bind(null, spaceKey, bag.id)}
        submitLabel="Save"
        className="space-y-4"
        footer={
          <ConfirmButton
            action={async () => {
              await deleteBag(spaceKey, bag.id);
              onGone?.();
            }}
            confirmLabel="Delete, and keep what’s in it"
          >
            Delete
          </ConfirmButton>
        }
      >
        <BagFields bag={bag} people={people} />
      </ActionForm>
      {isOrganizer(bag) && <GoesIn bag={bag} />}
      <div className="mt-5 border-t border-border pt-4">
        <button
          type="button"
          className="btn btn-quiet"
          onClick={(event) => {
            run(
              `${bag.name} stays home`,
              () => leaveBagBehind(spaceKey, tripId, bag.id),
              async () => {
                await bringBag(spaceKey, tripId, bag.id, bag.inside);
                if (small.length > 0) {
                  await putBagIn(spaceKey, tripId, small, bag.id);
                }
                if (inside.length > 0) {
                  await restoreItems(spaceKey, inside.map(placeOf), leg);
                }
              },
            );
            event.currentTarget.closest("dialog")?.close();
            onGone?.();
          }}
        >
          Leave it home this trip
        </button>
        <p className="mt-1.5 text-xs text-muted-foreground">
          The bag stays saved for other trips.
          {inside.length > 0 &&
            ` The ${inside.length} ${inside.length === 1 ? "thing" : "things"} in it for this trip ${around ? `go in ${around.name}` : "go back to “not in a bag yet”"}.`}
        </p>
      </div>
    </Sheet>
  );
}

/** Which bag a small one lies in, or by itself. A tap does it, with Undo. */
function GoesIn({ bag }: { bag: BagOnTrip }) {
  const { spaceKey, tripId, bags, run } = usePacking();
  const big = standing(bags).filter((one) => !isOrganizer(one));
  if (big.length === 0) return null;
  return (
    <div className="mt-5 border-t border-border pt-4">
      <p className="field-label">Goes in</p>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {[...big, null].map((into) => {
          const isHere = bag.inside === (into?.id ?? null);
          return (
            <button
              key={into?.id ?? "alone"}
              type="button"
              aria-pressed={isHere}
              className={`chip cursor-pointer ${isHere ? "chip-on" : ""}`}
              onClick={(event) => {
                event.currentTarget.closest("dialog")?.close();
                if (isHere) return;
                run(
                  into
                    ? `${bag.name} is in ${into.name}`
                    : `${bag.name} goes by itself`,
                  () => putBagIn(spaceKey, tripId, [bag.id], into?.id ?? null),
                  () => putBagIn(spaceKey, tripId, [bag.id], bag.inside),
                );
              }}
            >
              <span className="as-typed">{into?.name ?? "By itself"}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
