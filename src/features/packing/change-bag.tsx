"use client";

import { Layers2, Pencil, Shapes, Trash2, X } from "lucide-react";
import {
  type ReactNode,
  useEffect,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";
import { type Kept, PanelName, useKept } from "@/components/kit/panel-words";
import { PANEL_TITLE, SmallPanel } from "@/components/kit/small-panel";
import { toast } from "@/components/kit/toast-store";
import { saved } from "@/components/save-failed";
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
  putBagIn,
  restoreItems,
} from "./actions";
import { BAG_TILE, Kinds, Standing } from "./add-bag";
import {
  BAG_COLOR_VALUES,
  BAG_COLORS,
  BAG_KIND_VALUES,
  type BagOnTrip,
  goesInBag,
  insideOf,
  MAX_POCKETS,
  parsePockets,
  readKind,
  standing,
} from "./bags";
import { placeOf } from "./leg";
import { SORT_WITH, SortBags } from "./room/sort-bags";
import { usePacking } from "./selection";

/** A choice with a picture and a word side by side. */
const CHOICE = `${BAG_TILE} flex h-14 max-w-full flex-auto items-center justify-center gap-2 bg-white/70 px-2`;
const WIDE =
  "press mt-1.5 h-12 w-full cursor-pointer rounded-[18px] bg-white/70 text-base font-bold";

/** The pencil beside a bag's name in the list, and the bag it opens. */
export function EditBag({ bag, people }: { bag: BagOnTrip; people: Person[] }) {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="-my-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
        aria-label={`Change ${bag.name}`}
        onClick={() => setOpen(true)}
      >
        <Pencil className="size-4" aria-hidden />
      </button>
      <TripBagPanel
        bag={bag}
        people={people}
        isOpen={isOpen}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

/** A bag on the profile, and the panel a tap on it opens. */
export function ProfileBag({
  spaceKey,
  bag,
  people,
  className,
  children,
}: {
  spaceKey: string;
  bag: Bag;
  people: Person[];
  className: string;
  children: ReactNode;
}) {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={`Change ${bag.name}`}
        onClick={() => setOpen(true)}
      >
        {children}
      </button>
      <BagPanel
        spaceKey={spaceKey}
        bag={bag}
        people={people}
        isOpen={isOpen}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

/** A bag that is coming: change it, put it in another one, or leave it home. */
export function TripBagPanel({
  bag,
  people,
  isOpen,
  onClose,
}: {
  bag: BagOnTrip;
  people: Person[];
  isOpen: boolean;
  onClose: () => void;
}) {
  const { spaceKey, tripId, leg, items, bags, run } = usePacking();
  const inside = items.filter((item) => item.bag_id === bag.id);
  const small = insideOf(bags, bag.id).map(({ id }) => id);

  const leaveHome = () =>
    run(
      `${bag.name} stays home`,
      () => leaveBagBehind(spaceKey, tripId, bag.id),
      async () => {
        await bringBag(spaceKey, tripId, bag.id, bag.inside);
        if (small.length > 0) await putBagIn(spaceKey, tripId, small, bag.id);
        if (inside.length > 0) {
          await restoreItems(spaceKey, inside.map(placeOf), leg);
        }
      },
    );

  return (
    <BagPanel
      spaceKey={spaceKey}
      bag={bag}
      people={people}
      isOpen={isOpen}
      onClose={onClose}
    >
      {goesInBag(bag) ? (
        <GoesIn bag={bag} />
      ) : (
        <section aria-label={SORT_WITH} className="mt-3">
          <h3 className="mb-1 text-sm font-semibold text-muted-foreground">
            {SORT_WITH}
          </h3>
          <SortBags bag={bag} onDone={onClose} />
        </section>
      )}
      <button
        type="button"
        className={WIDE}
        onClick={() => {
          onClose();
          leaveHome();
        }}
      >
        Leave it home
      </button>
    </BagPanel>
  );
}

/**
 * One bag: large, then in every color, then whose it is. A tap on any of them
 * does it, so there is nothing to save. The name is changed where it stands,
 * and what is seldom wanted waits behind the three dots: another kind, its
 * pockets, and deleting it.
 */
function BagPanel({
  spaceKey,
  bag: savedBag,
  people,
  isOpen,
  onClose,
  children,
}: {
  spaceKey: string;
  bag: Bag;
  people: Person[];
  isOpen: boolean;
  onClose: () => void;
  /** What can be done with it on this trip. */
  children?: ReactNode;
}) {
  const [page, setPage] = useState<"kind" | "pockets" | null>(null);
  const [bag, show] = useOptimistic(savedBag, (now: Bag, to: BagChanges) => ({
    ...now,
    ...to,
  }));
  const [, startTransition] = useTransition();
  const typed = useKept(isOpen);
  const kind = readKind(bag.kind);

  const change = (to: BagChanges) =>
    startTransition(async () => {
      show(to);
      await saved(() => changeBag(spaceKey, bag.id, to));
    });

  const remove = () =>
    startTransition(async () => {
      let gone: Awaited<ReturnType<typeof deleteBag>> | undefined;
      await saved(async () => {
        gone = await deleteBag(spaceKey, bag.id);
      });
      if (!gone) return;
      const whole = gone;
      onClose();
      toast(`${bag.name} deleted`, {
        action: {
          label: "Undo",
          onClick: () => saved(() => bringBagBack(spaceKey, whole)),
        },
      });
    });

  const back = async () => {
    if (await typed.keep()) setPage(null);
  };

  return (
    <SmallPanel
      label={`Change ${bag.name}`}
      isOpen={isOpen}
      mayClose={typed.keep}
      onClose={() => {
        setPage(null);
        onClose();
      }}
      onBack={page ? back : undefined}
      acts={
        page
          ? []
          : [
              {
                label: "Another kind",
                icon: Shapes,
                onChoose: () => setPage("kind"),
              },
              {
                label: "Pockets",
                icon: Layers2,
                onChoose: () => setPage("pockets"),
              },
              { label: "Delete", icon: Trash2, onChoose: remove },
            ]
      }
      title={
        page ? (
          <h2 className={PANEL_TITLE}>
            {page === "kind" ? "Another kind" : "Pockets"}
          </h2>
        ) : (
          <PanelName
            key={bag.name}
            label="Name of the bag"
            name={bag.name}
            ownName={bag.name}
            max={40}
            kept={typed}
            onSave={async (name) =>
              // A bag always has a name: none typed leaves it as it was.
              !name.trim() || saved(() => changeBag(spaceKey, bag.id, { name }))
            }
          />
        )
      }
    >
      {page === "kind" && (
        <Kinds
          kinds={BAG_KIND_VALUES}
          chosen={kind}
          onPick={(to) => {
            change({ kind: to });
            setPage(null);
          }}
        />
      )}
      {page === "pockets" && (
        <Pockets
          pockets={bag.pockets}
          kept={typed}
          onChange={(pockets) => change({ pockets })}
        />
      )}
      {!page && (
        <>
          <div className="grid h-42 place-items-center">
            <Standing bag={{ kind, color: bag.color }} carryOn={148} />
          </div>
          <Colors bag={bag} onPick={(color) => change({ color })} />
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
          {children}
        </>
      )}
    </SmallPanel>
  );
}

/** The bag itself in every color. A zip bag and a carton come in one. */
function Colors({
  bag,
  onPick,
}: {
  bag: Bag;
  onPick: (color: BagChanges["color"]) => void;
}) {
  const kind = readKind(bag.kind);
  if (kind === "zip_bag" || kind === "other") return null;
  return (
    <fieldset className="mt-2 grid grid-cols-5 gap-0.5">
      <legend className="sr-only">Color</legend>
      {[null, ...BAG_COLOR_VALUES].map((color) => (
        <button
          key={color}
          type="button"
          aria-pressed={bag.color === color}
          aria-label={color ? BAG_COLORS[color].label : "Plain"}
          className={cn(BAG_TILE, "grid h-16 place-items-center")}
          onClick={() => onPick(color)}
        >
          <Standing bag={{ kind, color }} carryOn={56} />
        </button>
      ))}
    </fieldset>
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
      className={CHOICE}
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

/** Which bag a small one lies in, or by itself. A tap does it, with Undo. */
function GoesIn({ bag }: { bag: BagOnTrip }) {
  const { spaceKey, tripId, bags } = usePacking();
  const [inside, show] = useOptimistic(bag.inside);
  const [, startTransition] = useTransition();
  const big = standing(bags).filter((one) => !goesInBag(one));
  if (big.length === 0) return null;

  const put = (into: string | null, words?: string) =>
    startTransition(async () => {
      show(into);
      const isSaved = await saved(() =>
        putBagIn(spaceKey, tripId, [bag.id], into),
      );
      if (!isSaved || !words) return;
      toast(words, {
        action: { label: "Undo", onClick: () => put(bag.inside) },
      });
    });

  return (
    <fieldset className="mt-3 flex flex-wrap gap-1.5">
      <legend className="mb-1 pl-1.5 text-[15px] font-bold">Goes in</legend>
      {[...big, null].map((into) => {
        const isHere = inside === (into?.id ?? null);
        return (
          <button
            key={into?.id ?? "alone"}
            type="button"
            aria-pressed={isHere}
            className={CHOICE}
            onClick={() => {
              if (isHere) return;
              put(
                into?.id ?? null,
                into
                  ? `${bag.name} is in ${into.name}`
                  : `${bag.name} goes by itself`,
              );
            }}
          >
            {into && <Standing bag={into} carryOn={38} />}
            <span className="as-typed min-w-0 truncate font-bold">
              {into?.name ?? "By itself"}
            </span>
          </button>
        );
      })}
    </fieldset>
  );
}

/** The pockets it has, each with a cross, and a line to type one more. */
function Pockets({
  pockets,
  kept,
  onChange,
}: {
  pockets: string[];
  kept: Kept;
  onChange: (pockets: string[]) => void;
}) {
  const line = useRef<HTMLInputElement>(null);
  function add() {
    const field = line.current;
    if (!field?.value.trim()) return;
    onChange(parsePockets([...pockets, field.value].join(",")));
    field.value = "";
  }
  // One still being typed is added before the panel goes back or closes. Not
  // on leaving the field: the panel would grow under the finger that taps.
  useEffect(() =>
    kept.add(async () => {
      add();
      return true;
    }),
  );
  return (
    <ul className="mt-3 flex flex-wrap gap-1.5 pb-1">
      {pockets.map((pocket) => (
        <li key={pocket}>
          <button
            type="button"
            className="press as-typed flex h-11 cursor-pointer items-center gap-2 rounded-[14px] bg-white/80 pr-2.5 pl-3.5 font-semibold"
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
        <li className="min-w-36 flex-1">
          <input
            ref={line}
            aria-label="Add a pocket"
            placeholder="Shoe side"
            maxLength={40}
            enterKeyHint="done"
            className="as-typed h-11 w-full rounded-[14px] border-[1.5px] border-dashed border-foreground/40 bg-transparent px-3.5 text-base font-semibold placeholder:font-medium placeholder:text-muted-foreground"
            onKeyDown={({ key, nativeEvent }) => {
              if (key === "Enter" && !nativeEvent.isComposing) add();
            }}
          />
        </li>
      )}
    </ul>
  );
}
