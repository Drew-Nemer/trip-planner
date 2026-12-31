"use client";

import { Check, RotateCcw } from "lucide-react";
import {
  type ReactNode,
  Suspense,
  use,
  useEffect,
  useMemo,
  useState,
  useTransition,
} from "react";
import { ShelfThing } from "@/components/kit/day";
import { SheetPanel } from "@/components/sheet";
import type { PackingItem, Person } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { guessCategory } from "../categories";
import { HEADINGS, type HeadingKey, headingOf } from "../headings";
import { Drawn } from "../room/drawn";
import { Offer } from "../room/type-in";
import { usePacking } from "../selection";
import type { Group } from "./clues";
import { headingFor, type TripFacts } from "./facts";
import { type Suggestion, suggest } from "./suggest";
import { useTurnedDown } from "./turned-down";

type Props = {
  /** From `readTripFacts`, handed over without awaiting it. */
  facts: Promise<TripFacts | null>;
  /** Everything on the trip's list, whichever bag it is in. */
  items: PackingItem[];
  people: Person[];
  /** Whose things: a person's id, `EACH_PERSON`, or null for shared ones. */
  who: string | null;
  /** Only these kinds of thing, for a small bag; see `suggest`. */
  keep?: readonly string[];
  /** Adds one line as someone would type it, such as "9 Socks". */
  onAdd: (line: string, how: { shared: boolean }) => void;
  /** Adds several at once, and says whether that worked. */
  onAddMany: (some: Suggestion[]) => Promise<boolean>;
  /** Other ways to add, on the heading's line, also with nothing to suggest. */
  children?: ReactNode;
  className?: string;
};

/**
 * What this trip asks for that is not on the list yet, each added with one
 * tap. Nothing shows until the trip has been read, so nobody waits for it.
 */
export function SuggestedThings(props: Props) {
  return (
    <Suspense fallback={<Heading>{props.children}</Heading>}>
      <Suggestions {...props} />
    </Suspense>
  );
}

/** Every tile is as wide as its place, however long its reason is. */
const TILE = "flex shrink-0 *:w-full";
/** How many stand in the row. The next one moves up as one is added. */
const IN_ROW = 12;
/** How long a tick stands in the place of what was just added. */
const TICK_MS = 1100;

function Suggestions({
  facts: reading,
  items,
  people,
  who,
  keep,
  onAdd,
  onAddMany,
  children,
  className,
}: Props) {
  const facts = use(reading);
  const { tripId, bags, say } = usePacking();
  const { names: turnedDown, turn } = useTurnedDown(tripId, who);
  const [ticked, setTicked] = useState<{ one: Suggestion; at: number }[]>([]);
  const [open, setOpen] = useState(false);
  const found = useMemo(
    () =>
      facts
        ? suggest({
            facts,
            items,
            people,
            who,
            bags: bags.map((bag) => bag.kind),
            turnedDown,
            keep,
          })
        : [],
    [facts, items, people, who, bags, turnedDown, keep],
  );

  // Only one at a time leaves, the oldest first, so the row moves calmly.
  useEffect(() => {
    if (ticked.length === 0) return;
    const leave = setTimeout(
      () => setTicked(([, ...others]) => others),
      TICK_MS,
    );
    return () => clearTimeout(leave);
  }, [ticked]);

  const add = (one: Suggestion) => onAdd(one.typed, { shared: one.shared });
  const row = found
    .filter(({ often, name }) => !often && !isIn(ticked, name))
    .slice(0, IN_ROW - ticked.length);
  for (const { one, at } of ticked) row.splice(at, 0, one);

  if (!facts || (row.length === 0 && !open)) {
    return <Heading>{children}</Heading>;
  }
  return (
    <section aria-label="Suggestions" className={cn("min-w-0", className)}>
      <Heading title={headingFor(facts)}>
        {children}
        <HeadingLink onClick={() => setOpen(true)}>See all</HeadingLink>
      </Heading>
      <ul
        data-offers
        className="-mx-3 flex gap-2 overflow-x-auto overscroll-x-contain px-3 pt-2 [scrollbar-width:none] lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-y-3 lg:overflow-visible lg:px-0"
      >
        {row.map((one, at) => (
          <li
            key={one.name}
            className={cn(TILE, "w-19 lg:w-auto lg:nth-[n+5]:hidden")}
          >
            {isIn(ticked, one.name) ? (
              <Quiet one={one} badge={<Check strokeWidth={3} />} />
            ) : (
              <Offer
                name={one.name}
                why={one.why ?? undefined}
                className="w-full!"
                onAdd={() => {
                  focusNext();
                  setTicked((now) => [...now, { one, at }]);
                  add(one);
                }}
                onTurnDown={() => {
                  focusNext();
                  turn(one.name, true);
                  say(`${one.name}: not this trip`, async () =>
                    turn(one.name, false),
                  );
                }}
              />
            )}
          </li>
        ))}
      </ul>
      {open && (
        <SheetPanel title={headingFor(facts)} onClose={() => setOpen(false)}>
          <All
            found={found}
            turnedDown={turnedDown}
            onAdd={add}
            onAddMany={onAddMany}
            onTurn={turn}
          />
        </SheetPanel>
      )}
    </section>
  );
}

function Heading({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <header className="-my-2 flex min-h-11 items-center gap-4">
      <h3 className="mr-auto min-w-0 truncate text-sm font-semibold text-muted-foreground">
        {title}
      </h3>
      {children}
    </header>
  );
}

const LINK =
  "min-h-11 shrink-0 cursor-pointer text-sm font-semibold underline-offset-4 hover:underline";
const TILES =
  "grid grid-cols-[repeat(auto-fill,minmax(4.75rem,1fr))] gap-x-2 gap-y-4";

/** A way to add more, as words on the heading's line. */
export function HeadingLink({
  onClick,
  children,
}: {
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" className={LINK} onClick={onClick}>
      {children}
    </button>
  );
}

/**
 * For someone on a keyboard: what they chose is about to go, so the next offer
 * takes the focus. After a tap the focus is still in the field, and stays.
 */
function focusNext() {
  const here = document.activeElement?.closest("[data-offers] li");
  const list = here?.closest("[data-offers]");
  if (!here || !list) return;
  const offers = [...list.querySelectorAll("li")].filter(
    (li) => li.checkVisibility() && li.querySelector("button"),
  );
  const at = offers.indexOf(here as HTMLLIElement);
  (offers[at + 1] ?? offers[at - 1])?.querySelector("button")?.focus();
}

const isIn = (ticked: { one: Suggestion }[], name: string) =>
  ticked.some(({ one }) => one.name === name);

const GROUP_NAMES: Partial<Record<Group, string>> = {
  weather: "For the weather",
  plans: "For your plans",
  "goes-with": "Goes with your things",
  journey: "For the way there",
  usual: "You packed these before",
};

/** Kept together, whatever each of them is offered for. */
const TOGETHER: HeadingKey[] = ["electronics"];

function headingFrom({ name, group }: Suggestion): string {
  const { key, label } = headingOf(name);
  return TOGETHER.includes(key) ? label : (GROUP_NAMES[group] ?? label);
}

/** One heading: what most people bring, and what only waits to be tapped. */
type Under = { label: string; most: Suggestion[]; more: Suggestion[] };

/** In the order things are suggested; the everyday ones by what they are. */
export function groupsOf(found: Suggestion[]): Under[] {
  const groups = new Map<string, Under>();
  for (const label of [
    ...Object.values(GROUP_NAMES),
    ...Object.values(HEADINGS),
  ]) {
    groups.set(label, { label, most: [], more: [] });
  }
  for (const one of found) {
    const isMore = one.isExtra || one.often !== null;
    groups.get(headingFrom(one))?.[isMore ? "more" : "most"].push(one);
  }
  return [...groups.values()].filter(
    ({ most, more }) => most.length + more.length > 0,
  );
}

/**
 * Everything there is to suggest. It stays as it was when it was opened, so
 * nothing moves under a finger: what is added gets a tick, and what is turned
 * down waits there in case that was a slip. A button adds what can be seen
 * above it and nothing else; what fewer people bring waits behind "6 more".
 */
export function All({
  found,
  turnedDown,
  onAdd,
  onAddMany,
  onAddRest,
  onDone,
  onTurn,
}: {
  found: Suggestion[];
  turnedDown: string[];
  onAdd: (one: Suggestion) => void;
  /** Adds a whole group, and says whether that worked. */
  onAddMany: (some: Suggestion[]) => Promise<boolean>;
  /** The same for all that is left, with one button at the bottom. */
  onAddRest?: (some: Suggestion[]) => Promise<boolean>;
  /** Closes it, for whoever has added what they wanted. */
  onDone?: () => void;
  onTurn: (name: string, isDown: boolean) => void;
}) {
  const [groups] = useState(() => groupsOf(found));
  const [added, setAdded] = useState<string[]>([]);
  const [opened, setOpened] = useState<string[]>([]);
  const [isAdding, startAdding] = useTransition();
  const left = (some: Suggestion[]) =>
    some.filter(
      ({ name }) => !added.includes(name) && !turnedDown.includes(name),
    );
  const rest = left(groups.flatMap(({ most }) => most));
  const canAddRest = onAddRest !== undefined && rest.length > 1;
  // Whoever picked a few is done, and needn't take the rest to get out.
  const hasAdded = onDone !== undefined && added.length > 0;

  const addMany = (
    some: Suggestion[],
    how: (some: Suggestion[]) => Promise<boolean>,
  ) =>
    startAdding(async () => {
      if (!(await how(some))) return;
      startAdding(() =>
        setAdded((now) => [...now, ...some.map(({ name }) => name)]),
      );
    });

  const tile = (one: Suggestion) => (
    <li key={one.name} className={TILE}>
      {added.includes(one.name) ? (
        <Quiet one={one} badge={<Check strokeWidth={3} />} />
      ) : turnedDown.includes(one.name) ? (
        <button
          type="button"
          aria-label={`Bring back ${one.name}`}
          className="block w-full cursor-pointer"
          onClick={() => onTurn(one.name, false)}
        >
          <Quiet
            one={one}
            says="Not this trip"
            badge={<RotateCcw strokeWidth={3} />}
            className="opacity-50"
          />
        </button>
      ) : (
        <Offer
          name={one.name}
          why={one.why ?? undefined}
          className="w-full!"
          onAdd={() => {
            focusNext();
            setAdded((now) => [...now, one.name]);
            onAdd(one);
          }}
          onTurnDown={() => {
            focusNext();
            onTurn(one.name, true);
          }}
        />
      )}
    </li>
  );

  return (
    <>
      <div data-offers>
        {groups.map(({ label, most, more }) => {
          const still = left(most);
          const isOpen = opened.includes(label);
          const showMore = more.length > 0 && !isOpen && (
            <button
              type="button"
              aria-label={`${more.length} more under ${label}`}
              className={LINK}
              onClick={() => setOpened((now) => [...now, label])}
            >
              {more.length} more
            </button>
          );
          return (
            <section key={label} aria-label={label} className="mb-4">
              <header className="flex min-h-11 items-center gap-4">
                <h3 className="mr-auto text-sm font-semibold text-muted-foreground">
                  {label}
                </h3>
                {still.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Add these ${still.length} under ${label}`}
                    className={LINK}
                    disabled={isAdding}
                    onClick={() => addMany(still, onAddMany)}
                  >
                    Add these {still.length}
                  </button>
                )}
                {most.length === 0 && showMore}
              </header>
              {most.length > 0 && <ul className={TILES}>{most.map(tile)}</ul>}
              {most.length > 0 && showMore}
              {isOpen && (
                <ul
                  aria-label={`More under ${label}`}
                  className={cn(
                    TILES,
                    most.length > 0 && "mt-4 border-t border-border pt-4",
                  )}
                >
                  {more.map(tile)}
                </ul>
              )}
            </section>
          );
        })}
        <p className="text-xs text-muted-foreground">
          Weather by{" "}
          <a
            href="https://open-meteo.com/"
            target="_blank"
            rel="noreferrer"
            className="underline"
          >
            Open-Meteo
          </a>
        </p>
      </div>
      {(canAddRest || hasAdded) && (
        <div className="sticky bottom-0 -mx-5 -mb-5 mt-4 flex gap-2 border-t border-border bg-card px-5 py-3 sm:-mx-6 sm:-mb-6 sm:px-6">
          {canAddRest && (
            <button
              type="button"
              className={cn(
                "btn flex-1",
                hasAdded ? "btn-quiet" : "btn-primary",
              )}
              disabled={isAdding}
              onClick={() => addMany(rest, onAddRest)}
            >
              {isAdding ? "Adding…" : `Add all ${rest.length}`}
            </button>
          )}
          {hasAdded && (
            <button
              type="button"
              className="btn btn-primary flex-1"
              onClick={onDone}
            >
              Done
            </button>
          )}
        </div>
      )}
    </>
  );
}

/** A thing that is no offer any more, in the place where it was one. */
function Quiet({
  one: { name, quantity },
  badge,
  says = quantity > 1 ? `Added ${quantity}` : "Added",
  className,
}: {
  one: Suggestion;
  badge: ReactNode;
  says?: string;
  className?: string;
}) {
  return (
    <span className={cn("relative block w-full", className)}>
      <ShelfThing name={name} className="w-full!">
        <Drawn
          item={{ name, category: guessCategory(name), slot: null, look: null }}
        />
      </ShelfThing>
      <span className="block px-0.5 text-center text-[11px] leading-3.5 text-muted-foreground">
        {says}
      </span>
      <span
        aria-hidden
        className="absolute top-1 left-1 grid size-4 place-items-center rounded-[5px] bg-foreground text-background [&>svg]:size-3"
      >
        {badge}
      </span>
    </span>
  );
}
