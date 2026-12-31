"use client";

import { Check, ChevronDown, Undo2 } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { frost, PackCount, PackShelf } from "@/components/kit/day";
import { DragPiece, RollingNumber, SwipeRow } from "@/components/kit/motion";
import type { OutfitLinks } from "@/features/outfits/queries";
import { PersonTag } from "@/features/spaces/person-tag";
import type { PackingItem, Person } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { BagTray } from "../bag-tray";
import { type BagOnTrip, insideOf, withInside } from "../bags";
import { EditBag } from "../change-bag";
import { detailTags } from "../details";
import { OUT } from "../drop";
import {
  filterByShow,
  filterByWho,
  inNoBag,
  layOutPacking,
  type PackingShow,
  type PackingView,
  progress,
} from "../group";
import { looksInBag, looksWearing } from "../looks";
import { SelectAll, Selectable, usePacking } from "../selection";
import { findThings, isDraft, withAmount } from "../typing";
import { WORN } from "../wearing";
import { AllIn, useCameTrue } from "./all-in";
import { BagPicture } from "./bag-picture";
import { useFirstTime } from "./first-time";
import { LookFigure } from "./look-figure";
import { PackHome } from "./pack-home";
import styles from "./room.module.css";
import { RoomPicture } from "./room-picture";
import type { RoomGroup } from "./state";
import { artFor } from "./thing-art";
import { Finds, TypeIn } from "./type-in";
import type { Typing } from "./use-typing";
import { useRoom } from "./view-state";
import { isDone, placeIn, waitsFor } from "./where";

/** One run of rows under a heading. */
type Block = {
  key: string;
  label: string;
  /** Beside the heading: a look's figure. */
  picture?: ReactNode;
  /** The bag it stands for, with its pencil. */
  bag?: BagOnTrip | null;
  sections: { key: string; label: string | null; items: PackingItem[] }[];
};

const LAYOUTS: Record<RoomGroup, PackingView> = {
  kind: "list",
  bag: "bags",
  person: "people",
};

/** What a list says when it is a filter that emptied it. */
const NOTHING: Record<PackingShow, string> = {
  all: "Nothing here yet",
  left: "Nothing left to pack here",
  packed: "Nothing is packed here yet",
  loose: "Everything here is in a bag",
};

/** By then the first row has slid open and shut, in milliseconds. */
const NUDGED = 2000;

/** The heading for what has no bag yet, under a bag's own things. */
const NO_BAG = "waits";
/** The heading for what someone has on when they leave, under the whole trip. */
const ON = "worn";

/** How many pictures stand on the line that folds away what is packed. */
const PEEK = 6;

/**
 * The open bag, or the whole trip, as a list with everything said in words.
 * What is packed folds into one line under each heading, so the list gets
 * shorter as the bag gets fuller.
 */
export function BagList({
  bag,
  people,
  links,
  days,
  typing,
  leftBehind,
  onEdit,
  empty,
  more,
  children,
}: {
  /** Null is the whole trip. */
  bag: BagOnTrip | null;
  people: Person[];
  links: OutfitLinks;
  /** The day each look is first worn. */
  days: Record<string, string>;
  typing: Typing;
  /** On the way home: things that were never ticked on the way there. */
  leftBehind: ReadonlySet<string>;
  onEdit: (id: string) => void;
  /** What stands here while nothing is on the list. */
  empty: ReactNode;
  /** What to add, under the line while nothing is typed. */
  more: ReactNode;
  children?: ReactNode;
}) {
  const { items, asItLay, wearing, bags, leg, selecting } = usePacking();
  // Everything below is laid out as it lay before the taps of this moment, so
  // that the next row is still there for the next tap. A row and a count show
  // the thing as it is.
  const everything = items.map(asItLay);
  const asIs = new Map(items.map((item) => [item.id, item]));
  const now = (some: PackingItem[]) =>
    some.map((item) => asIs.get(item.id) ?? item);
  const { finding } = typing;
  // What someone has on when they leave is not part of the work. What is typed
  // is looked for among everything.
  const toBring = everything.filter(({ id }) => !wearing.has(id));
  const all = finding ? everything : toBring;
  const { state, go } = useRoom();
  // A bag's list has what is in the small bags in it, too.
  const within = bag && withInside(bags, bag.id);
  const isHere = (item: PackingItem) =>
    !within || within.has(item.bag_id ?? "");
  const here = filterByWho(all, state.who).filter(isHere);
  // What is typed is looked for everywhere, whatever else is hidden.
  const shown = finding
    ? findThings(here, finding)
    : filterByShow(here, state.show);
  const elsewhere =
    finding && bag
      ? findThings(all, finding).filter((item) => !isHere(item))
      : [];
  // A look needs all of its pieces, whichever bag they go in.
  const layOut = (some: PackingItem[], pieces: PackingItem[]): Block[] =>
    state.view === "looks"
      ? byLook(some, pieces, everything, within, links, days, people)
      : layOutPacking(some, LAYOUTS[state.group], people, {
          bags: bag ? [bag, ...insideOf(bags, bag.id)] : bags,
          sort: state.sort,
        });
  const inOrder = layOut(
    shown,
    bag && !finding ? filterByShow(all, state.show) : shown,
  );
  // How far each heading is, with what the list hides counted in. What was
  // looked for is not a part of the work, so it has no count.
  const counts = new Map(
    finding
      ? []
      : layOut(here, bag ? all : here).map(({ key, sections }) => [
          key,
          progress(now(sections.flatMap(({ items }) => items))),
        ]),
  );
  // Folding only makes sense where what is packed comes last anyway.
  const folds =
    state.show !== "packed" && state.sort === "left" && !selecting && !finding;
  // What is finished stands below what is not, as it was when the list was
  // opened: a heading must not jump away under the thumb that ticks its last
  // thing.
  const listed = [bag?.id, state.view, state.group, state.show, leg].join();
  // biome-ignore lint/correctness/useExhaustiveDependencies: decided once for each list
  const finished = useMemo(
    () =>
      new Set(
        inOrder
          .filter(({ sections }) =>
            sections.every(({ items }) => items.every((item) => item.packed)),
          )
          .map(({ key }) => key),
      ),
    [listed],
  );
  const blocks = folds
    ? [
        ...inOrder.filter(({ key }) => !finished.has(key)),
        ...inOrder.filter(({ key }) => finished.has(key)),
      ]
    : inOrder;
  if (elsewhere.length > 0) {
    blocks.push({
      key: "elsewhere",
      label: "Not in this bag",
      sections: [{ key: "all", label: null, items: elsewhere }],
    });
  }
  // What has no bag yet can go in this one from here, as from its shelf.
  const waits =
    bag && !finding && state.show !== "packed"
      ? waitsFor(bag, filterByWho(all, state.who), bags)
      : [];
  if (waits.length > 0) {
    blocks.push({
      key: NO_BAG,
      label: "No bag yet",
      sections: [{ key: "all", label: null, items: waits }],
    });
  }
  const on =
    !bag && !finding && state.show === "all"
      ? filterByWho(everything, state.who).filter(({ id }) => wearing.has(id))
      : [];
  if (on.length > 0) {
    blocks.push({
      key: ON,
      label: WORN,
      sections: [{ key: "all", label: null, items: on }],
    });
  }
  const placeFor = bag && placeIn(bag, bags);
  const theirs = filterByWho(items, state.who).filter(
    ({ id }) => !wearing.has(id),
  );
  const bagless = waits.length > 0 && bag ? waitsFor(bag, theirs, bags) : [];
  const toPack = bagless.filter((item) => !item.packed);
  const count = progress([...theirs.filter(isHere), ...toPack]);
  const done = !!bag && isDone(bag, theirs, bags);
  const isNews = useCameTrue(done);
  // The same thing can be under two looks, but only one row shows the way.
  const [first] = blocks.flatMap(({ key, sections }) =>
    sections
      .flatMap(({ items }) => items)
      .filter((item) => !item.packed && key !== ON)
      .map((item) => `${key} ${item.id}`),
  );
  const [nudge, endNudge] = useFirstTime(
    "swipe-to-pack",
    Boolean(first) && !selecting && !typing.open,
    { touch: true },
  );
  // Once is enough: it does not play again for the next row.
  useEffect(() => {
    if (!nudge) return;
    const over = window.setTimeout(endNudge, NUDGED);
    return () => window.clearTimeout(over);
  }, [nudge, endNudge]);
  const nameOf = (lookId: string) =>
    links.outfits.find(({ id }) => id === lookId)?.name;
  /** `under` is the heading, which a row need not say again. */
  const row = (item: PackingItem, under: string) => {
    const goesIn =
      under === NO_BAG && inNoBag([item], bags).length > 0
        ? placeFor?.(item).id
        : undefined;
    return (
      <Row
        key={item.id}
        item={item}
        people={people}
        looks={looksWearing(item.id, links)
          // Under its own look, only the choice it is for is news.
          .filter(({ id, name }) => id !== under || name !== nameOf(under))
          .map(({ name }) => name)}
        note={
          leftBehind.has(item.id) && !item.packed ? "Left at home?" : undefined
        }
        showOwner={
          (state.group !== "person" || under === ON) &&
          state.who === "all" &&
          people.length > 1 &&
          item.person_id !== bag?.person_id
        }
        // A look's pieces can be in other bags than the one being looked at.
        showBag={
          state.group !== "bag" &&
          under !== NO_BAG &&
          under !== ON &&
          item.bag_id !== bag?.id
        }
        into={goesIn}
        isOn={under === ON}
        nudge={nudge && `${under} ${item.id}` === first}
        onEdit={() => onEdit(item.id)}
      />
    );
  };

  const isEmpty = everything.length === 0 && !typing.open;
  return (
    <div
      className={styles.list}
      data-foot={selecting ? "picking" : typing.open ? "adding" : "count"}
    >
      <RoomPicture bags={isEmpty} />
      {isEmpty ? (
        empty
      ) : (
        <div className={cn(frost("open"), styles.sheet)}>
          {!selecting && (
            <div
              data-adding
              className="grid grid-cols-[minmax(0,1fr)] gap-2 pt-3 pb-2"
            >
              <TypeIn typing={typing} />
              {typing.open &&
                (typing.value.trim() ? <Finds typing={typing} listed /> : more)}
            </div>
          )}
          {blocks.length === 0 && !typing.open && (
            <p className="py-6 text-center text-muted-foreground">
              {NOTHING[state.show]}
            </p>
          )}
          {blocks.map((block) => {
            const items = block.sections.flatMap((section) => section.items);
            const isFolded = folds && block.key !== NO_BAG;
            const packed = isFolded ? items.filter((item) => item.packed) : [];
            const count = counts.get(block.key);
            return (
              <section
                key={block.key}
                aria-label={block.label}
                className="border-t border-foreground/12 py-3 first:border-t-0"
              >
                <div className="flex min-h-8 items-center gap-2.5 text-sm">
                  {block.picture}
                  <h2 className="min-w-0 truncate font-semibold text-muted-foreground">
                    {block.label}
                  </h2>
                  {count && count.total > 0 && <HeadingCount {...count} />}
                  {block.bag && <EditBag bag={block.bag} people={people} />}
                  <span className="ml-auto">
                    <SelectAll ids={items.map((item) => item.id)} />
                  </span>
                </div>
                {block.sections.map((section) => {
                  const rows = isFolded
                    ? section.items.filter((item) => !item.packed)
                    : section.items;
                  if (rows.length === 0) return null;
                  return (
                    <div key={section.key}>
                      {section.label && (
                        <h3 className="pt-1 text-xs font-semibold text-muted-foreground">
                          {section.label}
                        </h3>
                      )}
                      <ul>{now(rows).map((item) => row(item, block.key))}</ul>
                    </div>
                  );
                })}
                {packed.length > 0 && (
                  <PackedLine items={packed}>
                    {now(packed).map((item) => row(item, block.key))}
                  </PackedLine>
                )}
              </section>
            );
          })}
          {children}
        </div>
      )}

      {!selecting && !isEmpty && (
        // On a phone the keyboard leaves half a screen, so the rows get it.
        <div className={cn(styles.foot, typing.open && "max-lg:hidden")}>
          <PackShelf
            count={
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-label={bag ? `Open ${bag.name}` : "Show the bags"}
                  className="-my-2 grid h-11 w-10 shrink-0 cursor-pointer place-items-center"
                  onClick={() => go({ view: "open" })}
                >
                  <BagPicture
                    bag={bag ?? { kind: "suitcase", color: null }}
                    height={32}
                  />
                </button>
                <div className="flex min-w-0 flex-1 items-center gap-3 lg:grid lg:gap-1">
                  <PackCount
                    {...count}
                    bagless={bagless.length - toPack.length}
                    allIn={
                      done ? (
                        <AllIn total={count.total} isNew={isNews} />
                      ) : undefined
                    }
                    where={leg === "home" ? "to go home" : undefined}
                    className="min-w-0 flex-1"
                  />
                  <PackHome />
                </div>
              </div>
            }
          />
        </div>
      )}
      {/* The bags line up at the foot while a row is being carried. */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--frame-bottom)+0.625rem)] z-30 flex justify-center">
        <BagTray bags={bags} items={everything} />
      </div>
    </div>
  );
}

/** The looks, each with its own pieces, then what no look needs. */
function byLook(
  shown: PackingItem[],
  pieces: PackingItem[],
  all: PackingItem[],
  within: ReadonlySet<string | null> | null,
  links: OutfitLinks,
  days: Record<string, string>,
  people: Person[],
): Block[] {
  const inBag =
    within && new Set(looksInBag(within, all, links).map((look) => look.id));
  const piecesOf = (outfitId: string, from: PackingItem[]) => {
    const ids = new Set(
      links.items
        .filter((link) => link.outfit_id === outfitId)
        .map((link) => link.packing_item_id),
    );
    return from.filter((item) => ids.has(item.id));
  };
  const worn = new Set(links.items.map((link) => link.packing_item_id));
  const rest = shown.filter((item) => !worn.has(item.id));
  const block = (
    key: string,
    label: string,
    items: PackingItem[],
    picture?: ReactNode,
  ): Block => ({
    key,
    label,
    picture,
    sections: [{ key: "all", label: null, items }],
  });
  return [
    ...links.outfits
      .filter((outfit) => !inBag || inBag.has(outfit.id))
      .map((outfit) =>
        block(
          outfit.id,
          [days[outfit.id], outfit.name].filter(Boolean).join(", "),
          piecesOf(outfit.id, pieces),
          <span
            aria-hidden
            className="grid h-13 w-14 shrink-0 justify-items-center overflow-hidden rounded-lg bg-[#dfe9ee]"
          >
            <LookFigure
              outfit={outfit}
              items={all}
              links={links}
              people={people}
              className="h-70"
            />
          </span>,
        ),
      ),
    block(
      "none",
      links.outfits.length > 0 ? "Not in an outfit" : "All of it",
      rest,
    ),
  ].filter(({ sections }) => sections[0].items.length > 0);
}

/** How many of the things under a heading are in: "3 of 14". */
function HeadingCount({ packed, total }: { packed: number; total: number }) {
  return (
    <span className="shrink-0 font-bold text-brand">
      <span className="sr-only">{`${packed} of ${total} packed`}</span>
      <span aria-hidden>
        <RollingNumber value={packed} /> of {total}
      </span>
    </span>
  );
}

/** What is packed under one heading, as one line that opens. */
function PackedLine({
  items,
  children,
}: {
  items: PackingItem[];
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-label={`${items.length} packed`}
        className="flex min-h-13 w-full cursor-pointer items-center gap-2.5 text-left"
        onClick={() => setOpen(!open)}
      >
        <span className="flex min-w-0 flex-1 items-center gap-2" aria-hidden>
          {!open &&
            items.slice(0, PEEK).map((item) => (
              <span key={item.id} className="grid h-9 w-7.5 shrink-0">
                {artFor(item).picture}
              </span>
            ))}
        </span>
        <span className="flex shrink-0 items-center gap-2 text-sm font-bold text-muted-foreground">
          Packed
          <ChevronDown
            className={`size-4 text-muted-foreground motion-safe:transition-transform ${open ? "rotate-180" : ""}`}
            aria-hidden
          />
        </span>
      </button>
      {open && <ul>{children}</ul>}
    </>
  );
}

/**
 * Off the list and in the hand, where the copy is a div, it is a card. It
 * rides above the finger, so the bag underneath stays in view.
 */
const IN_HAND =
  "[div&]:-mt-12 [div&]:max-w-60 [div&]:rounded-2xl [div&]:bg-card [div&]:px-3";

/** A swipe to the right packs, one to the left takes out, everywhere. */
const SWIPES = {
  pack: { label: "Pack", icon: Check },
  out: { label: "Take out", icon: Undo2, tone: "plain" as const },
};

/** One thing in words. A tap on its name changes it, and a swipe ticks it. */
function Row({
  item,
  people,
  looks,
  note,
  showOwner,
  showBag,
  into,
  isOn,
  nudge,
  onEdit,
}: {
  item: PackingItem;
  people: Person[];
  looks: string[];
  note?: string;
  showOwner: boolean;
  showBag: boolean;
  /** The bag it goes in with its tick, for a thing that has none yet. */
  into?: string;
  /** Someone has it on when they leave, so it has nothing to tick. */
  isOn: boolean;
  /** Slides open once, to show that it can. */
  nudge: boolean;
  onEdit: () => void;
}) {
  const { tick, putIn, wearing, bags } = usePacking();
  // Ticked without a bag is not in this one yet.
  const isIn = item.packed && !into;
  const pack = () => (into ? putIn(item.id, into) : tick(item.id, true));
  const details = [
    note,
    ...detailTags(item),
    showBag &&
      (item.bag ??
        (wearing.has(item.id) ? WORN : bags.length > 0 && "No bag yet")),
    // The main one is where a thing is anyway.
    item.pocket && !/^main\b/i.test(item.pocket) && item.pocket,
  ]
    .filter(Boolean)
    .join(" · ");
  const name = withAmount(item);
  const forLooks = looks.length > 0 && `For ${looks.join(", ")}`;

  return (
    <Selectable
      id={item.id}
      name={name}
      detail={[forLooks, details].filter(Boolean).join(" · ")}
    >
      <li inert={isDraft(item.id)}>
        <SwipeRow
          right={isIn ? undefined : { ...SWIPES.pack, onSwipe: pack }}
          left={
            isIn
              ? { ...SWIPES.out, onSwipe: () => tick(item.id, false) }
              : undefined
          }
          disabled={isDraft(item.id)}
          nudge={nudge}
          className="rounded-xl"
          faceClassName="flex items-center bg-transparent data-[side]:bg-[#fffdf8]"
        >
          <DragPiece
            id={item.id}
            type={item.bag_id ?? OUT}
            lift="hold"
            onActivate={onEdit}
            className={`flex min-h-15 min-w-0 flex-1 cursor-pointer rounded-xl focus-visible:-outline-offset-2 items-center gap-3 py-1.5 text-left ${IN_HAND}`}
          >
            <span
              className={`grid h-10.5 w-11 shrink-0 ${isIn ? "opacity-50" : ""}`}
            >
              {artFor(item).picture}
            </span>
            <span className="min-w-0 flex-1 leading-5">
              <span
                className={`line-clamp-2 break-words font-bold ${isIn ? "text-muted-foreground" : ""}`}
              >
                {name}
              </span>
              {forLooks && (
                <span
                  className={`block truncate text-[13px] font-semibold ${isIn || isOn ? "text-muted-foreground" : "text-[var(--to-pack-words,var(--hot))]"}`}
                >
                  {forLooks}
                </span>
              )}
              {details && (
                <span className="block truncate text-[13px] text-muted-foreground">
                  {details}
                </span>
              )}
            </span>
            {showOwner && (
              <PersonTag people={people} personId={item.person_id} />
            )}
          </DragPiece>
          {!isOn && (
            <label className="-mr-2 grid size-11 shrink-0 cursor-pointer place-items-center">
              <input
                type="checkbox"
                className="peer sr-only"
                aria-label={`${item.name} packed`}
                checked={isIn}
                onChange={() => (isIn ? tick(item.id, false) : pack())}
              />
              <span
                className={`grid size-6.5 place-items-center rounded-[0.5625rem] border-2 transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-foreground ${
                  isIn
                    ? "border-muted-foreground bg-transparent text-muted-foreground"
                    : "border-foreground bg-white"
                }`}
              >
                {isIn && <Check className="size-4" strokeWidth={3.5} />}
              </span>
            </label>
          )}
        </SwipeRow>
      </li>
    </Selectable>
  );
}
