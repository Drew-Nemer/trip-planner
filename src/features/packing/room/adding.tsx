"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useEffectEvent,
  useState,
  useTransition,
} from "react";
import { saved } from "@/components/save-failed";
import { SheetPanel } from "@/components/sheet";
import { useAsked } from "@/features/offline/asked-day";
import type { Person } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { addBasics, removeItems } from "../actions";
import { goesInBag, readKind } from "../bags";
import { ReadyLists } from "../ready-lists";
import { usePacking } from "../selection";
import { SOUVENIRS } from "../souvenirs";
import type { TripFacts } from "../suggest/facts";
import { HeadingLink, SuggestedThings } from "../suggest/suggested-things";
import { useAddMany } from "../suggest/use-add-many";
import { WhatToBring } from "../suggest/what-to-bring";
import { FromTrip } from "./from-trip";
import styles from "./room.module.css";
import { SORT_WITH, SortBags } from "./sort-bags";
import { bagInView } from "./state";
import { Offer, Whose } from "./type-in";
import { useBegun } from "./use-begun";
import { type Typing, useTyping } from "./use-typing";
import { useRoom } from "./view-state";
import { MADE_FOR } from "./where";

const AddingContext = createContext<Typing | null>(null);
/** Opens the panel with everything this trip asks for. */
const IdeasContext = createContext<() => void>(() => {});
export const useIdeas = () => useContext(IdeasContext);
/** What the trip asks for, not awaited. */
const FactsContext = createContext<Promise<TripFacts | null> | null>(null);
export const useFacts = () => useContext(FactsContext);

/** `?start=ideas` in the address opens it right away. */
const START = "start";
const IDEAS = "ideas";

/** The one line things are typed into, wherever it shows and is opened from. */
export function useAdding(): Typing {
  const typing = useContext(AddingContext);
  if (!typing) throw new Error("Used outside Adding");
  return typing;
}

/**
 * Shares the line between the strip, which opens it, and the bag it is in, and
 * the panel that says what to bring, which stays while its first thing fills
 * the empty page behind it.
 */
export function Adding({
  people,
  me,
  facts,
  children,
}: {
  people: Person[];
  /** Whoever uses this phone. */
  me: string | null;
  /** From `readTripFacts`, not awaited. */
  facts: Promise<TripFacts | null>;
  children: ReactNode;
}) {
  const { bags } = usePacking();
  const { state } = useRoom();
  const into = bagInView(state);
  const bag = bags.find((one) => one.id === into) ?? null;
  const typing = useTyping(bag, people, me);
  const [isOpen, setOpen] = useState(false);
  const { who, setWho } = typing;
  // What is shared is only a small part of what a trip asks for.
  const open = useCallback(() => {
    if (!who) setWho(people[0]?.id ?? "");
    setOpen(true);
  }, [who, setWho, people]);

  const asked = useAsked(START, undefined);
  const openAsked = useEffectEvent(() => {
    open();
    // Opened once: a reload, or coming back, shows the page itself.
    const url = new URL(window.location.href);
    url.searchParams.delete(START);
    window.history.replaceState(null, "", url);
  });
  useEffect(() => {
    if (asked === IDEAS) openAsked();
  }, [asked]);

  return (
    <AddingContext value={typing}>
      <IdeasContext value={open}>
        <FactsContext value={facts}>{children}</FactsContext>
        {isOpen && (
          <WhatToBring
            facts={facts}
            people={people}
            typing={typing}
            onClose={() => setOpen(false)}
          />
        )}
      </IdeasContext>
    </AddingContext>
  );
}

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
  const addMany = useAddMany(typing);
  const begun = useBegun(starts);
  const [open, setOpen] = useState<"lists" | "got" | "bags" | null>(null);
  const bag = bags.find((one) => one.id === state.bag);
  const madeFor = bag && MADE_FOR[readKind(bag.kind)];
  // One level only: a small bag holds things, not other bags.
  const sorts = bag && !goesInBag(bag) ? bag : null;

  if (leg === "home") {
    const left = SOUVENIRS.filter((name) => !got.includes(name));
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
        onAddMany={addMany}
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
            opensOn={madeFor?.includes("toiletries") ? "toiletries" : undefined}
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

/** Starts an empty list with the few things nobody goes without. */
export function StartBasics({
  who,
  className,
  children,
}: {
  /** A person's id, `EACH_PERSON`, or null for a shared list. */
  who: string | null;
  className?: string;
  children: ReactNode;
}) {
  const { spaceKey, tripId, say } = usePacking();
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      className={className}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          let ids: string[] = [];
          const worked = await saved(async () => {
            ids = await addBasics(spaceKey, tripId, who);
          });
          if (worked) {
            startTransition(() =>
              say(`Added ${ids.length} things`, () =>
                removeItems(spaceKey, ids),
              ),
            );
          }
        })
      }
    >
      {pending ? "Adding…" : children}
    </button>
  );
}
