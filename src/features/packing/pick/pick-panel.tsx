"use client";

import { Check, Plus } from "lucide-react";
import { type ReactNode, useTransition } from "react";
import { ShelfThing } from "@/components/kit/day";
import { SheetPanel } from "@/components/sheet";
import { cn } from "@/lib/utils";
import {
  afterWord,
  type Pickable,
  type PickGroup,
  turned,
  wordFor,
} from "./pick";

/**
 * A panel full of things to pick from: what comes along from an old trip, or
 * what goes into a collection. A black check is picked, faded with a plus is
 * not, and a tap turns one into the other. The word beside a heading does it
 * for everything under it.
 *
 * It saves nothing and holds nothing. `picked` stays with whoever opens it, so
 * it is still there when other `groups` are shown, and when it opens again.
 *
 *     const [picked, setPicked] = useState<string[]>([]);
 *     <PickPanel
 *       title="Ski stuff"
 *       groups={groups}
 *       picked={picked}
 *       onPicked={setPicked}
 *       button={`Add ${picked.length} to Lake Placid`}
 *       onDone={() => add(picked)}
 *       onClose={close}
 *     />
 */
export function PickPanel({
  title,
  line,
  groups,
  picked,
  onPicked,
  button,
  onDone,
  onClose,
  children,
}: {
  title: string;
  /** One line under the title. */
  line?: string;
  groups: PickGroup[];
  /** The ids of what is picked, never of what is on the list already. */
  picked: string[];
  onPicked: (ids: string[]) => void;
  /** What it does, with how many: "Bring 58 things". None while there is
   *  nothing to pick from yet. */
  button: string | null;
  /** It rests until this is done. The panel closes when its opener says so. */
  onDone: () => void | Promise<void>;
  /** Closed without the button. */
  onClose: () => void;
  /** Stands above the things: a name to type, a row of trips, a skeleton. */
  children?: ReactNode;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <SheetPanel title={title} onClose={onClose}>
      {line && (
        <p className="-mt-2 mb-2 text-[15px] leading-5 text-muted-foreground">
          {line}
        </p>
      )}
      {children}
      {groups.map((group) => (
        <Under
          key={group.key}
          group={group}
          picked={picked}
          onPicked={onPicked}
        />
      ))}
      {button && (
        <div className="sticky bottom-0 z-10 -mx-5 mt-4 -mb-5 border-t border-border bg-card px-5 py-3 sm:-mx-6 sm:-mb-6 sm:px-6">
          <button
            type="button"
            className="btn btn-primary min-h-14 w-full rounded-2xl text-base"
            disabled={pending || picked.length === 0}
            onClick={() => startTransition(async () => onDone())}
          >
            {button}
          </button>
        </div>
      )}
    </SheetPanel>
  );
}

const GRID =
  "grid grid-cols-[repeat(auto-fill,minmax(4.25rem,1fr))] gap-x-2 gap-y-3.5";
/** Runs to the panel's edges, so the next one looks out from there. */
const ROW =
  "-mx-5 -my-1 flex gap-2 overflow-x-auto overscroll-x-contain px-5 py-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:mx-0 lg:my-0 lg:grid lg:grid-cols-[repeat(auto-fill,minmax(4.25rem,1fr))] lg:gap-y-3.5 lg:p-0";

function Under({
  group,
  picked,
  onPicked,
}: {
  group: PickGroup;
  picked: string[];
  onPicked: (ids: string[]) => void;
}) {
  const { label, line, things, inRow } = group;
  const word = wordFor(group, picked);
  return (
    <section aria-label={label} className="mb-3">
      <header className="flex min-h-11 items-center gap-4">
        <div className="mr-auto">
          <h3 className="text-[15px] font-bold">{label}</h3>
          {line && (
            <p className="pb-1.5 text-[13px] leading-4 text-muted-foreground">
              {line}
            </p>
          )}
        </div>
        {word && (
          <button
            type="button"
            aria-label={`${word} under ${label}`}
            className="-mr-2 min-h-11 shrink-0 cursor-pointer px-2 text-sm font-semibold text-muted-foreground underline-offset-4 hover:underline"
            onClick={() => onPicked(afterWord(group, picked))}
          >
            {word}
          </button>
        )}
      </header>
      <ul className={inRow ? ROW : GRID}>
        {things.map((thing) => (
          <li
            key={thing.id}
            className={cn("flex *:w-full", inRow && "w-19 shrink-0 lg:w-auto")}
          >
            <Tile
              thing={thing}
              isPicked={picked.includes(thing.id)}
              onTurn={() => onPicked(turned(picked, thing.id))}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What a tile says aloud: its name, how many, whose, and the note. */
const spoken = (says: string, { owner, note, isListed }: Pickable) =>
  [says, owner?.name, isListed ? ON_THE_LIST : note].filter(Boolean).join(", ");

const ON_THE_LIST = "On the list";

function Tile({
  thing,
  isPicked,
  onTurn,
}: {
  thing: Pickable;
  isPicked: boolean;
  onTurn: () => void;
}) {
  const { name, picture, count = 1, note, owner, isListed } = thing;
  const isOff = isListed || !isPicked;
  const says = count > 1 ? `${name} ×${count}` : name;
  const under = isListed ? ON_THE_LIST : note;
  const inside = (
    <span aria-hidden className="block">
      <ShelfThing
        name={says}
        className={cn(
          "w-full!",
          isOff &&
            "text-muted-foreground *:first:bg-foreground/4! *:first:shadow-none!",
        )}
      >
        <span className={cn("grid place-items-center", isOff && "opacity-40")}>
          {picture}
        </span>
      </ShelfThing>
      {under && (
        <span className="block text-center text-[11px] leading-3.5 text-muted-foreground">
          {under}
        </span>
      )}
      {owner && (
        <span
          className={cn(
            "absolute top-10.5 right-1 grid h-4 min-w-4 place-items-center rounded-[5px] px-1 text-[11px] font-extrabold text-white lg:top-17",
            isOff && "opacity-50",
          )}
          style={{ background: owner.color }}
        >
          {owner.letters}
        </span>
      )}
      {!isListed && (
        <span
          className={cn(
            "absolute top-1 left-1 grid size-4.5 place-items-center rounded-[5px] border-[1.5px] border-foreground [&>svg]:size-3",
            isPicked
              ? "bg-foreground text-background"
              : "bg-white text-foreground",
          )}
        >
          {isPicked ? <Check strokeWidth={3.5} /> : <Plus strokeWidth={3} />}
        </span>
      )}
    </span>
  );
  if (isListed) {
    return (
      <span role="img" aria-label={spoken(says, thing)} className="relative">
        {inside}
      </span>
    );
  }
  return (
    <button
      type="button"
      aria-pressed={isPicked}
      aria-label={spoken(says, thing)}
      className="press relative cursor-pointer self-start"
      onClick={onTurn}
    >
      {inside}
    </button>
  );
}
