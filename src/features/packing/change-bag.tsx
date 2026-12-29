"use client";

import { Ellipsis, Pencil, X } from "lucide-react";
import {
  type ReactNode,
  useId,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";
import { toast } from "@/components/kit/toast-store";
import { RemoveButton } from "@/components/remove-button";
import { saved } from "@/components/save-failed";
import { SheetPanel, usePanel } from "@/components/sheet";
import { CroquisFigure } from "@/features/outfits/croquis/croquis-figure";
import { figureOf } from "@/features/spaces/avatar";
import type { Bag, Person } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import {
  type BagChanges,
  bringBag,
  bringBagBack,
  changeBag,
  deleteBag,
  leaveBagBehind,
  restoreItems,
} from "./actions";
import { Kinds, Standing } from "./add-bag";
import {
  BAG_COLOR_VALUES,
  BAG_COLORS,
  MAX_POCKETS,
  parsePockets,
  readKind,
} from "./bags";
import { usePacking } from "./selection";

const PENCIL =
  "-my-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-foreground/5 hover:text-foreground";
const TILE =
  "press cursor-pointer rounded-[18px] outline-offset-0 aria-pressed:bg-white aria-pressed:outline-[2.5px] aria-pressed:outline-foreground";

/** A bag on the packing page: change it, leave it home, or delete it. */
export function EditBag({
  bag,
  people,
  className = PENCIL,
  children = <Pencil className="size-4" aria-hidden />,
  onGone,
}: {
  bag: Bag;
  people: Person[];
  className?: string;
  children?: ReactNode;
  /** Once it is not coming any more. */
  onGone?: () => void;
}) {
  const { spaceKey, tripId, items } = usePacking();
  const inside = items.filter((item) => item.bag_id === bag.id);
  return (
    <ChangeBag
      spaceKey={spaceKey}
      bag={bag}
      people={people}
      className={className}
      onGone={onGone}
      footer={
        <RemoveButton
          className="press mt-2 h-12 w-full cursor-pointer rounded-[18px] bg-white/70 font-bold"
          gone={`${bag.name} stays home`}
          remove={async () => {
            await leaveBagBehind(spaceKey, tripId, bag.id);
            onGone?.();
          }}
          restore={async () => {
            await bringBag(spaceKey, tripId, bag.id);
            if (inside.length > 0) await restoreItems(spaceKey, inside);
          }}
        >
          Leave it home
        </RemoveButton>
      }
    >
      {children}
    </ChangeBag>
  );
}

/**
 * Something to tap, and the bag it opens: as large as it fits, then in every
 * color, then whose it is. A tap on any of them does it, there is nothing to
 * save. The name is changed where it stands, and what is seldom wanted waits
 * behind the three dots: another kind, its pockets, and deleting it.
 */
export function ChangeBag({
  spaceKey,
  bag: savedBag,
  people,
  className,
  children,
  footer,
  onGone,
}: {
  spaceKey: string;
  bag: Bag;
  people: Person[];
  className?: string;
  children: ReactNode;
  footer?: ReactNode;
  onGone?: () => void;
}) {
  const { isThere, open, panel } = usePanel();
  const [bag, show] = useOptimistic(savedBag, (now: Bag, to: BagChanges) => ({
    ...now,
    ...to,
  }));
  const [, startTransition] = useTransition();
  const kind = readKind(bag.kind);
  const [isMore, setIsMore] = useState(false);
  const more = useId();

  const change = (to: BagChanges) =>
    startTransition(async () => {
      show(to);
      await saved(() => changeBag(spaceKey, bag.id, to));
    });

  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={`Change ${bag.name}`}
        onClick={() => {
          setIsMore(false);
          open();
        }}
      >
        {children}
      </button>
      {isThere && (
        <SheetPanel
          {...panel}
          title={
            <BagName name={bag.name} onRename={(name) => change({ name })} />
          }
          tools={
            <button
              type="button"
              className="btn-icon -mr-3"
              aria-label="More for this bag"
              aria-expanded={isMore}
              aria-controls={more}
              onClick={() => setIsMore(!isMore)}
            >
              <Ellipsis className="size-5" aria-hidden />
            </button>
          }
        >
          <div className="grid h-40 place-items-center">
            <Standing bag={bag} carryOn={150} />
          </div>
          {kind !== "other" && (
            <fieldset className="mt-3 grid grid-cols-5 gap-1.5">
              <legend className="sr-only">Color</legend>
              {[null, ...BAG_COLOR_VALUES].map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-pressed={bag.color === color}
                  aria-label={color ? BAG_COLORS[color].label : "Plain"}
                  className={cn(TILE, "grid h-16 place-items-center")}
                  onClick={() => change({ color })}
                >
                  <Standing bag={{ kind, color }} carryOn={56} />
                </button>
              ))}
            </fieldset>
          )}
          {people.length > 1 && (
            <fieldset className="mt-3 flex flex-wrap gap-1.5">
              <legend className="sr-only">Whose</legend>
              {people.map((person) => (
                <Owner
                  key={person.id}
                  faces={[person]}
                  name={person.name}
                  chosen={bag.person_id === person.id}
                  onPick={() => change({ person_id: person.id })}
                />
              ))}
              <Owner
                faces={people.slice(0, 2)}
                name={people.length === 2 ? "Both" : "Everyone"}
                chosen={bag.person_id === null}
                onPick={() => change({ person_id: null })}
              />
            </fieldset>
          )}
          {footer}
          <div id={more} hidden={!isMore && kind !== "other"}>
            <h3 className="mt-5 mb-1 text-[15px] font-bold">Kind</h3>
            <Kinds chosen={kind} onPick={(kind) => change({ kind })} />
            <Pockets
              pockets={bag.pockets}
              onChange={(pockets) => change({ pockets })}
            />
            <RemoveButton
              className="btn btn-danger mt-4"
              gone={`${bag.name} deleted`}
              remove={async () => {
                const gone = await deleteBag(spaceKey, bag.id);
                onGone?.();
                return gone;
              }}
              restore={(gone) => bringBagBack(spaceKey, gone)}
            >
              Delete this bag
            </RemoveButton>
          </div>
        </SheetPanel>
      )}
    </>
  );
}

/** The panel's title is the bag's name, and typing over it renames the bag. */
function BagName({
  name,
  onRename,
}: {
  name: string;
  onRename: (name: string) => void;
}) {
  return (
    <label className="group flex cursor-text items-center gap-2">
      <input
        key={name}
        data-saves-itself
        aria-label="The bag’s name"
        className="as-typed field-sizing-content min-w-12 max-w-full truncate rounded-md bg-transparent pr-1 italic outline-offset-4"
        defaultValue={name}
        maxLength={40}
        size={Math.max(4, name.length)}
        enterKeyHint="done"
        onKeyDown={({ key, nativeEvent, currentTarget }) => {
          if (key === "Enter" && !nativeEvent.isComposing) currentTarget.blur();
        }}
        onBlur={({ currentTarget }) => {
          const typed = currentTarget.value.trim();
          if (typed && typed !== name) onRename(typed);
          else currentTarget.value = name;
        }}
      />
      <Pencil
        className="size-4 shrink-0 text-muted-foreground group-focus-within:invisible"
        aria-hidden
      />
    </label>
  );
}

function Owner({
  faces,
  name,
  chosen,
  onPick,
}: {
  faces: Person[];
  name: string;
  chosen: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={chosen}
      className={cn(
        TILE,
        "flex h-14 min-w-0 flex-1 basis-24 items-center justify-center gap-2 bg-white/60 px-2",
      )}
      onClick={onPick}
    >
      <span className="flex shrink-0 -space-x-3">
        {faces.map((person) => (
          <CroquisFigure
            key={person.id}
            looks={[]}
            label=""
            crop="face"
            className="stage size-9 rounded-xl"
            {...figureOf(person.avatar)}
          />
        ))}
      </span>
      <span className="as-typed min-w-0 truncate font-bold">{name}</span>
    </button>
  );
}

/** The pockets it has, each with a cross, and a line to type one more. */
function Pockets({
  pockets,
  onChange,
}: {
  pockets: string[];
  onChange: (pockets: string[]) => void;
}) {
  const line = useRef<HTMLInputElement>(null);
  function add() {
    const field = line.current;
    if (!field?.value.trim()) return;
    onChange(parsePockets([...pockets, field.value].join(",")));
    field.value = "";
  }
  return (
    <>
      <h3 className="mt-5 mb-1.5 text-[15px] font-bold">Pockets</h3>
      <ul className="flex flex-wrap gap-1.5">
        {pockets.map((pocket) => (
          <li key={pocket}>
            <button
              type="button"
              className="press as-typed flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-white/70 pr-2.5 pl-3.5 text-sm font-semibold"
              aria-label={`Remove ${pocket}`}
              onClick={() => {
                onChange(pockets.filter((one) => one !== pocket));
                toast(`${pocket} removed`, {
                  action: { label: "Undo", onClick: () => onChange(pockets) },
                });
              }}
            >
              {pocket}
              <X className="size-4 text-muted-foreground" aria-hidden />
            </button>
          </li>
        ))}
        {pockets.length < MAX_POCKETS && (
          <li className="min-w-32 flex-1">
            <input
              ref={line}
              data-saves-itself
              aria-label="Add a pocket"
              placeholder="Shoe side"
              maxLength={40}
              enterKeyHint="done"
              className="as-typed h-11 w-full rounded-xl border-[1.5px] border-dashed border-foreground/35 bg-transparent px-3.5 text-sm font-semibold placeholder:font-medium placeholder:text-muted-foreground"
              onKeyDown={({ key, nativeEvent }) => {
                if (key === "Enter" && !nativeEvent.isComposing) add();
              }}
              onBlur={add}
            />
          </li>
        )}
      </ul>
    </>
  );
}
