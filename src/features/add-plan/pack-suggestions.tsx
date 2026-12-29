"use client";

import { ArrowLeft, Check, ListChecks } from "lucide-react";
import {
  type ReactNode,
  Suspense,
  use,
  useEffect,
  useMemo,
  useState,
} from "react";
import { toast } from "@/components/kit/toast-store";
import { readKind } from "@/features/packing/bags";
import { guessCategory } from "@/features/packing/categories";
import { lastThing } from "@/features/packing/last-thing";
import { ReadyLists } from "@/features/packing/ready-lists";
import { Drawn } from "@/features/packing/room/drawn";
import { MADE_FOR } from "@/features/packing/room/where";
import { suggest } from "@/features/packing/suggest/suggest";
import { useTurnedDown } from "@/features/packing/suggest/turned-down";
import { nameKey, suggestPacking } from "@/features/packing/words";
import type { PackBag, PackingTo } from "./use-pack-way";

/** Where the trip can't be read: what is needed and forgotten most. */
const USUAL = [
  "Phone charger",
  "Toothbrush",
  "Sunglasses",
  "Water bottle",
  "Headphones",
  "Sunscreen",
  "Underwear",
  "Pajamas",
  "Medication",
  "Umbrella",
];
const IN_ROW = 12;
/** The row keeps it with nothing in it, so the line stays where it is. */
const HEIGHT = "h-22.5 shrink-0";
/** How long a tick stands in the place of what was tapped, once it is in. */
const TICK_MS = 900;
/** By then it did not save, and is there to tap again. */
const GIVE_UP_MS = 6000;

type Offer = { name: string; line: string; shared: boolean };

type Props = PackingTo & {
  text: string;
  tripId: string;
  who: string | null;
  days: string[];
  /** The bag they go in, unless there is a better one for a thing. */
  into: PackBag | null;
  onPick: (line: string, how: { shared: boolean }) => void;
  /** Adds a line for someone from a ready-made list, and returns the new ids. */
  onList: (who: string | null, line: string) => Promise<string[]>;
  onTakeOut: (ids: string[]) => Promise<unknown>;
};

/** Things that go on the list with one tap, by what is being typed. */
export default function PackSuggestions(props: Props) {
  const { text, listed, onPick } = props;
  const { before, typed } = lastThing(text);
  const [isList, setList] = useState(false);
  // A tap puts its words on the line for a moment. That is not typing.
  const [tapped, setTapped] = useState<string>();
  if (typed.trim() && text !== tapped) {
    const have = new Set(listed.map(({ name }) => nameKey(name)));
    const found = suggestPacking(typed).filter(
      (name) => !have.has(nameKey(name)),
    );
    return (
      <Row
        offers={found.map((name) => ({ name, line: name, shared: false }))}
        listed={listed}
        onPick={(line) => onPick(before + line, { shared: false })}
      />
    );
  }
  if (isList) return <Lists {...props} onBack={() => setList(false)} />;
  return (
    <Suspense fallback={<div className={HEIGHT} />}>
      <ForThisTrip
        {...props}
        before={text === tapped ? "" : before}
        onPick={(line, how) => {
          setTapped(line);
          onPick(line, how);
        }}
      >
        <Tile
          says="Lists"
          label="Ready-made lists"
          onClick={() => setList(true)}
        >
          <ListChecks className="size-7" strokeWidth={1.75} />
        </Tile>
      </ForThisTrip>
    </Suspense>
  );
}

/** What this trip asks for and is not on the list yet, best first. */
function ForThisTrip({
  before,
  facts: reading,
  tripId,
  listed,
  people,
  who,
  bags,
  into,
  onPick,
  children,
}: Props & { before: string; children: ReactNode }) {
  const facts = use(reading);
  const { names: turnedDown } = useTurnedDown(tripId, who);
  const offers = useMemo((): Offer[] => {
    if (!facts) {
      const have = new Set(listed.map(({ name }) => nameKey(name)));
      return USUAL.filter((name) => !have.has(nameKey(name))).map((name) => ({
        name,
        line: name,
        shared: false,
      }));
    }
    return suggest({
      facts,
      items: listed,
      people,
      who,
      bags: bags.map(({ kind }) => kind),
      turnedDown,
      keep: into ? MADE_FOR[readKind(into.kind)] : undefined,
    })
      .filter(({ often }) => !often)
      .map(({ name, typed, shared }) => ({ name, line: typed, shared }));
  }, [facts, listed, people, who, bags, into, turnedDown]);
  return (
    <Row
      offers={offers}
      listed={listed}
      onPick={(line, shared) =>
        // With things typed in front of it, it is for the same person.
        onPick(before + line, { shared: shared && before === "" })
      }
    >
      {children}
    </Row>
  );
}

function Row({
  offers,
  listed,
  onPick,
  children,
}: {
  offers: Offer[];
  listed: Props["listed"];
  onPick: (line: string, shared: boolean) => void;
  children?: ReactNode;
}) {
  // What was tapped keeps its place for a moment, so that the next one does
  // not move under the finger.
  const [ticked, setTicked] = useState<{ one: Offer; at: number }[]>([]);
  const oldest = ticked[0]?.one.name;
  const isIn =
    oldest !== undefined &&
    listed.some(({ name }) => nameKey(name) === nameKey(oldest));
  useEffect(() => {
    if (oldest === undefined) return;
    const leave = setTimeout(
      () => setTicked(([, ...others]) => others),
      isIn ? TICK_MS : GIVE_UP_MS,
    );
    return () => clearTimeout(leave);
  }, [oldest, isIn]);

  const isTicked = (name: string) =>
    ticked.some(({ one }) => one.name === name);
  const row = offers
    .filter(({ name }) => !isTicked(name))
    .slice(0, IN_ROW - ticked.length);
  for (const { one, at } of ticked) row.splice(at, 0, one);
  if (row.length === 0 && !children) return <div className={HEIGHT} />;
  return (
    <ul
      aria-label="Add with one tap"
      className="-mx-3 flex shrink-0 gap-0.5 overflow-x-auto overscroll-x-contain px-2.5 [scrollbar-width:none]"
    >
      {row.map((one, at) => (
        <li key={one.name} className="shrink-0">
          <Tile
            says={one.line}
            label={
              isTicked(one.name) ? `${one.name}, added` : `Pack ${one.line}`
            }
            isDone={isTicked(one.name)}
            onClick={() => {
              if (isTicked(one.name)) return;
              setTicked((now) => [...now, { one, at }]);
              onPick(one.line, one.shared);
            }}
          >
            <Drawn
              item={{
                name: one.name,
                category: guessCategory(one.name),
                look: null,
                slot: null,
              }}
            />
          </Tile>
        </li>
      ))}
      {children && <li className="shrink-0">{children}</li>}
    </ul>
  );
}

/** A picture with its name under it, and nothing around it. */
function Tile({
  says,
  label,
  isDone = false,
  onClick,
  children,
}: {
  says: string;
  label: string;
  isDone?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      // The line keeps the cursor, and a phone its keyboard.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className="press flex w-19 cursor-pointer flex-col items-center gap-0.5 rounded-2xl py-1 text-center text-[0.8125rem] leading-4 font-semibold hover:bg-accent"
    >
      <span className="relative grid h-12 place-items-center" aria-hidden>
        <span className={isDone ? "opacity-35" : undefined}>{children}</span>
        {isDone && (
          <Check className="absolute size-7 text-brand" strokeWidth={3} />
        )}
      </span>
      <span className="line-clamp-2 min-h-8">{says}</span>
    </button>
  );
}

/** The ready-made lists, in the place of the row they were opened from. */
function Lists({
  listed,
  bags,
  who,
  days,
  onList,
  onTakeOut,
  onBack,
}: Props & { onBack: () => void }) {
  return (
    <div className="px-1">
      <ReadyLists
        back={
          <button
            type="button"
            className="-mb-3 -ml-1 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full pr-3 font-semibold hover:bg-foreground/5"
            onClick={onBack}
          >
            <ArrowLeft className="size-4" aria-hidden />
            Suggestions
          </button>
        }
        personId={who}
        days={days.length}
        // A bag that is coming is not also a thing to put in a bag.
        listed={[...listed, ...bags].map(({ name }) => name)}
        onAdd={onList}
        onAll={async (adding) => {
          onBack();
          const ids = await adding;
          if (ids.length === 0) return;
          toast(`Added ${ids.length} things`, {
            action: { label: "Undo", onClick: () => void onTakeOut(ids) },
          });
        }}
      />
    </div>
  );
}
