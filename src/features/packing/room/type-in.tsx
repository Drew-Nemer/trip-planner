"use client";

import { ChevronDown, Plus, Search, Users, X } from "lucide-react";
import { type ReactNode, useRef } from "react";
import { ShelfThing } from "@/components/kit/day";
import { useFieldInSight } from "@/features/add-plan/field-in-sight";
import { EACH_PERSON } from "@/features/spaces/by-person";
import { Face } from "@/features/spaces/face";
import type { PackingItem } from "@/lib/database.types";
import { readPastedList } from "@/lib/pasted-list";
import { cn } from "@/lib/utils";
import { guessCategory } from "../categories";
import { inNoBag } from "../group";
import { usePacking } from "../selection";
import { WORN } from "../wearing";
import { BagPicture } from "./bag-picture";
import { Drawn } from "./drawn";
import { TYPED, type Typing } from "./use-typing";

const drawn = (name: string) => (
  <Drawn
    item={{ name, category: guessCategory(name), slot: null, look: null }}
  />
);

/**
 * The line that things are typed into: the thing's picture as soon as it has a
 * name, whose it is, the bag it goes in, and Add. It finds what is on the list
 * already at the same time. Enter adds, and it stays ready for the next.
 */
export function TypeIn({
  typing,
  onFocus,
  className,
}: {
  typing: Typing;
  onFocus?: () => void;
  className?: string;
}) {
  const { bags, leg } = usePacking();
  const { value, setValue, thing } = typing;
  const form = useRef<HTMLFormElement>(null);
  useFieldInSight(form, true);
  return (
    <form
      ref={form}
      tabIndex={-1}
      data-type-in
      className={cn(
        "flex h-13 items-center gap-1 rounded-2xl border-2 border-foreground/25 bg-white p-1 outline-none focus-within:border-foreground",
        className,
      )}
      onSubmit={(event) => {
        event.preventDefault();
        typing.add();
      }}
    >
      <span
        data-tile={TYPED}
        className="grid size-9 shrink-0 place-items-center text-muted-foreground *:max-h-9 *:max-w-9"
        aria-hidden
      >
        {thing ? drawn(thing) : <Search className="size-4.5" />}
      </span>
      <input
        ref={typing.field}
        value={value}
        onFocus={() => {
          if (!typing.open) typing.start();
          onFocus?.();
        }}
        onChange={(event) => setValue(event.target.value)}
        onPaste={(event) => {
          // A box of one line would run a pasted list together.
          const things = readPastedList(event.clipboardData.getData("text"));
          if (!things) return;
          event.preventDefault();
          typing.add(things.join("\n"));
        }}
        onKeyDown={(event) => {
          if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
          if (value) setValue("");
          else typing.stop();
        }}
        // 16px or more, or an iPhone zooms in on it.
        className="as-typed h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
        aria-label="Add or find a thing"
        placeholder={
          typing.isSlow
            ? "Saving…"
            : leg === "home"
              ? "Got there: mug…"
              : "Add or find"
        }
        enterKeyHint="enter"
        autoComplete="off"
      />
      {typing.open && (
        <>
          {typing.choices.length > 0 && <Whose typing={typing} />}
          {bags.length > 0 && <Where typing={typing} />}
        </>
      )}
      {value.trim() && (
        <button
          type="submit"
          className="h-full shrink-0 cursor-pointer rounded-xl bg-foreground px-3 text-sm font-bold text-background"
        >
          Add
        </button>
      )}
      <span aria-live="polite" className="sr-only">
        {typing.added && `Added ${typing.added}`}
      </span>
    </form>
  );
}

/** A small button that opens the phone's own list of choices. */
function Pick({
  label,
  value,
  onPick,
  options,
  className,
  children,
}: {
  label: string;
  value: string;
  onPick: (value: string) => void;
  options: { value: string; name: string }[];
  className?: string;
  /** What it is set to. */
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "relative flex h-full shrink-0 items-center gap-1 rounded-xl bg-foreground/7 px-1.5 text-sm font-semibold focus-within:outline-2 focus-within:outline-foreground hover:bg-foreground/12",
        className,
      )}
    >
      {children}
      <ChevronDown
        className="size-3.5 shrink-0 text-muted-foreground"
        aria-hidden
      />
      <select
        aria-label={label}
        // Not smaller than 16px, or an iPhone zooms in on it.
        className="absolute inset-0 size-full cursor-pointer text-base opacity-0"
        value={value}
        onChange={(event) => onPick(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.name}
          </option>
        ))}
      </select>
    </span>
  );
}

const NO_BAG = "none";

/** The bag it goes in, guessed from what it is until someone says. */
function Where({ typing }: { typing: Typing }) {
  const { into, places } = typing;
  return (
    <Pick
      label="Where it goes"
      value={into?.id ?? NO_BAG}
      onPick={(id) =>
        typing.setInto(places.find((bag) => bag.id === id) ?? null)
      }
      options={[
        ...places.map(({ id, name }) => ({ value: id, name })),
        { value: NO_BAG, name: "No bag yet" },
      ]}
      className={typing.value ? "max-w-[38%]" : "max-w-[46%]"}
    >
      {into && <BagPicture bag={into} height={24} />}
      <span
        className={cn(
          "as-typed min-w-0 truncate",
          // On a phone the words need the room, and the bag itself stands out.
          typing.value && into && "max-lg:hidden",
        )}
        aria-hidden
      >
        {into?.name ?? "No bag"}
      </span>
    </Pick>
  );
}

/** Whose it will be: a face, two people for shared, or everyone. */
export function Whose({
  typing: { who, setWho, choices },
  named = false,
}: {
  typing: Typing;
  /** Says it in words too, where there is room. */
  named?: boolean;
}) {
  const person = choices.find(({ id }) => id === who);
  const name = person?.name ?? (who === EACH_PERSON ? "Each of us" : "Shared");
  return (
    <Pick
      label="Whose is it"
      value={who}
      onPick={setWho}
      options={[
        { value: "", name: "Shared" },
        ...choices.map(({ id, name }) => ({ value: id, name })),
        { value: EACH_PERSON, name: "Each of us" },
      ]}
      className={cn(named && "h-11 px-2.5")}
    >
      <span className="flex shrink-0 -space-x-2" aria-hidden>
        {person ? (
          <Face person={person} className="size-6" />
        ) : who === EACH_PERSON ? (
          choices
            .slice(0, 2)
            .map((one) => <Face key={one.id} person={one} className="size-6" />)
        ) : (
          <Users className="size-5" />
        )}
      </span>
      {named && <span aria-hidden>{name}</span>}
    </Pick>
  );
}

/**
 * What is typed, under the line: the things before it, the ones that are on
 * the list already, and new ones it could mean.
 */
export function Finds({
  typing,
  listed = false,
  className,
}: {
  typing: Typing;
  /** What is on the list already shows as rows below. */
  listed?: boolean;
  className?: string;
}) {
  const { wearing, bags, tick, putIn } = usePacking();
  const { before, offers, addBefore, placeFor } = typing;
  const found = listed ? [] : typing.found;
  // One in no bag goes where it would go if it were typed now.
  const pack = (item: PackingItem) => {
    const into = inNoBag([item], bags).length > 0 && placeFor(item.name);
    if (into && !item.packed) putIn(item.id, into.id);
    else tick(item.id, !item.packed);
  };
  if (before.length + found.length + offers.length === 0) return null;
  return (
    <ul
      className={cn(
        "flex gap-1.5 overflow-x-auto overscroll-x-contain pt-1 [scrollbar-width:none]",
        className,
      )}
    >
      {before.map((name) => (
        <li key={`before ${name}`} className="w-17 shrink-0">
          <ShelfThing name={name} className="w-full!">
            {drawn(name)}
          </ShelfThing>
        </li>
      ))}
      {found.map((item) => (
        <li key={item.id} className="w-17 shrink-0">
          <button
            type="button"
            aria-pressed={item.packed}
            aria-label={
              wearing.has(item.id)
                ? `${item.name}, ${WORN}`
                : `${item.name}, ${item.packed ? "packed" : "still to pack"}, ${item.bag ? `in ${item.bag}` : "no bag yet"}`
            }
            className="block w-full cursor-pointer"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              pack(item);
              addBefore();
            }}
          >
            <span className={cn("block", item.packed && "opacity-45")}>
              <ShelfThing name={item.name} className="w-full!">
                <Drawn item={item} />
              </ShelfThing>
            </span>
            <span className="block truncate px-0.5 text-center text-[11px] leading-3.5 text-muted-foreground">
              {item.packed && "In "}
              {bags.find(({ id }) => id === item.bag_id)?.name ??
                (wearing.has(item.id) ? "Wearing it" : "No bag yet")}
            </span>
          </button>
        </li>
      ))}
      {offers.map((name) => (
        <li key={name} className="shrink-0">
          <Offer name={name} onAdd={() => typing.add(name)} />
        </li>
      ))}
    </ul>
  );
}

/**
 * A new thing to add with one tap, drawn as it will look: what the typed words
 * could mean, or something this trip asks for.
 */
export function Offer({
  name,
  onAdd,
  why,
  onTurnDown,
  className = "w-17!",
}: {
  name: string;
  onAdd: () => void;
  /** A few words on why it is offered: "Rain on Tuesday". */
  why?: string;
  /** Puts a small cross in its corner, for "not on this trip". */
  onTurnDown?: () => void;
  /** Its width, like the things it stands among. */
  className?: string;
}) {
  return (
    <span className="relative shrink-0 self-start">
      <button
        type="button"
        aria-label={why ? `Add ${name}. ${why}` : `Add ${name}`}
        className="relative block w-full cursor-pointer"
        // The field keeps the cursor, ready for the next one.
        onMouseDown={(event) => event.preventDefault()}
        onClick={onAdd}
      >
        <ShelfThing name={name} className={className}>
          <span className="opacity-55">{drawn(name)}</span>
        </ShelfThing>
        {why && (
          <span className="line-clamp-2 px-0.5 text-center text-[11px] leading-3.5 text-muted-foreground">
            {why}
          </span>
        )}
        <Plus
          className={cn(
            "absolute top-1 size-4 rounded-[5px] bg-foreground p-0.5 text-background",
            onTurnDown ? "left-1" : "right-1",
          )}
          strokeWidth={3}
          aria-hidden
        />
      </button>
      {onTurnDown && (
        <button
          type="button"
          aria-label={`Not ${name} this time`}
          className="absolute -top-1.5 -right-1.5 grid size-9 cursor-pointer place-items-center text-muted-foreground"
          onMouseDown={(event) => event.preventDefault()}
          onClick={onTurnDown}
        >
          <X className="size-3.5" aria-hidden />
        </button>
      )}
    </span>
  );
}
