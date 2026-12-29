"use client";

import {
  createContext,
  type ReactNode,
  useContext,
  useState,
  useTransition,
} from "react";
import { saved } from "@/components/save-failed";
import { SheetPanel } from "@/components/sheet";
import type { Person } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { addBasics, removeItems } from "../actions";
import { type BagKind, isOrganizer, readKind } from "../bags";
import { ReadyLists } from "../ready-lists";
import { usePacking } from "../selection";
import type { TripFacts } from "../suggest/facts";
import { HeadingLink, SuggestedThings } from "../suggest/suggested-things";
import { FromTrip } from "./from-trip";
import styles from "./room.module.css";
import { SortBags } from "./sort-bags";
import { Offer, Whose } from "./type-in";
import { useBegun } from "./use-begun";
import { type Typing, useTyping } from "./use-typing";
import { useRoom } from "./view-state";

const AddingContext = createContext<Typing | null>(null);

/** The one line things are typed into, wherever it shows and is opened from. */
export function useAdding(): Typing {
  const typing = useContext(AddingContext);
  if (!typing) throw new Error("Used outside Adding");
  return typing;
}

/** Shares the line between the strip, which opens it, and the bag it is in. */
export function Adding({
  people,
  children,
}: {
  people: Person[];
  children: ReactNode;
}) {
  const { bags } = usePacking();
  const { state } = useRoom();
  const bag = bags.find((one) => one.id === state.bag) ?? null;
  return (
    <AddingContext value={useTyping(bag, people)}>{children}</AddingContext>
  );
}

const SORT_WITH = "A bag to sort with";
/** What people mostly bring back, for one tap. */
const GOT = ["Souvenir", "Gift", "New clothes", "Food or drink"];
/** What a small bag is offered, by what it is made for. */
const WASHING = ["toiletries", "beauty", "health"];
const MADE_FOR: Partial<Record<BagKind, readonly string[]>> = {
  toiletry: WASHING,
  zip_bag: WASHING,
  shoe_bag: ["shoes"],
  jewelry: ["jewelry"],
  cube: ["clothing"],
  pouch: ["electronics", "documents"],
};

/**
 * Under the line while nothing is typed: what this trip asks for, and the ways
 * to add a lot at once.
 */
export function AddMore({
  people,
  facts,
  days,
  starts,
  got,
  className,
}: {
  people: Person[];
  /** From `readTripFacts`, not awaited. */
  facts: Promise<TripFacts | null>;
  /** How long the trip is, for the amounts in the ready-made lists. */
  days: number;
  /** The trip's first day. */
  starts: string;
  /** The names of what was got on the trip so far. */
  got: string[];
  className?: string;
}) {
  const { spaceKey, items, gone, bags, leg, say } = usePacking();
  const { state } = useRoom();
  const typing = useAdding();
  const begun = useBegun(starts);
  const [open, setOpen] = useState<"lists" | "got" | "bags" | null>(null);
  const bag = bags.find((one) => one.id === state.bag);
  const madeFor = bag && MADE_FOR[readKind(bag.kind)];
  // One level only: a small bag holds things, not other bags.
  const sorts = bag && !isOrganizer(bag) ? bag : null;

  if (leg === "home") {
    const left = GOT.filter((name) => !got.includes(name));
    if (left.length === 0) return null;
    return (
      <ul className={cn("flex gap-2 overflow-x-auto pt-1", className)}>
        {left.map((name) => (
          <li key={name}>
            <Offer name={name} onAdd={() => typing.add(name)} />
          </li>
        ))}
      </ul>
    );
  }
  return (
    <div className={cn("min-w-0", className)}>
      <SuggestedThings
        facts={facts}
        // What was turned down is not asked for again.
        items={[...items, ...gone]}
        people={people}
        who={typing.who || null}
        keep={madeFor}
        onAdd={(line, how) => typing.add(line, how)}
      >
        {begun && (
          <HeadingLink onClick={() => setOpen("got")}>Got here</HeadingLink>
        )}
        {sorts && (
          <span className={styles.sortLink}>
            <HeadingLink onClick={() => setOpen("bags")}>Bags</HeadingLink>
          </span>
        )}
        <HeadingLink onClick={() => setOpen("lists")}>Lists</HeadingLink>
      </SuggestedThings>
      {sorts && (
        <section className={styles.sortRow} aria-label={SORT_WITH}>
          <h3 className="text-sm font-semibold text-muted-foreground">
            {SORT_WITH}
          </h3>
          <SortBags bag={sorts} />
        </section>
      )}
      {sorts && open === "bags" && (
        <SheetPanel title={SORT_WITH} onClose={() => setOpen(null)}>
          <SortBags bag={sorts} named onDone={() => setOpen(null)} />
        </SheetPanel>
      )}
      {open === "lists" && (
        <SheetPanel title="Ready-made lists" onClose={() => setOpen(null)}>
          {typing.choices.length > 0 && (
            <p className="-mt-2 mb-3 flex items-center gap-2 text-sm font-semibold">
              For <Whose typing={typing} named />
            </p>
          )}
          <ReadyLists
            personId={typing.who || null}
            days={days}
            // A bag that is coming is not also a thing to put in a bag.
            listed={[
              ...items.map((item) => item.name),
              ...bags.flatMap(({ name, kind }) =>
                kind === "toiletry" ? [name, "Toiletry bag"] : name,
              ),
            ]}
            opensOn={madeFor === WASHING ? "toiletries" : undefined}
            onAdd={typing.put}
            onAll={async (adding) => {
              setOpen(null);
              const ids = await adding;
              if (ids.length === 0) return;
              say(`Added ${ids.length} things`, () =>
                removeItems(spaceKey, ids),
              );
            }}
          />
        </SheetPanel>
      )}
      {open === "got" && (
        <SheetPanel title="Got on the trip" onClose={() => setOpen(null)}>
          <FromTrip people={people} got={got} />
        </SheetPanel>
      )}
    </div>
  );
}

/** Starts an empty list with what most people bring, with one Undo. */
export function StartBasics({
  who,
  children,
}: {
  /** A person's id, `EACH_PERSON`, or null for a shared list. */
  who: string | null;
  children: ReactNode;
}) {
  const { spaceKey, tripId, say } = usePacking();
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      className="btn btn-primary"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          let ids: string[] = [];
          const worked = await saved(async () => {
            ids = await addBasics(spaceKey, tripId, who);
          });
          if (worked) {
            say(`Added ${ids.length} things`, () => removeItems(spaceKey, ids));
          }
        })
      }
    >
      {pending ? "Adding…" : children}
    </button>
  );
}
