"use client";

import { Plus } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  frost,
  LookCard,
  LookRow,
  PackCount,
  PackShelf,
  ShelfThing,
} from "@/components/kit/day";
import { DragPiece, DropTarget } from "@/components/kit/motion";
import type { OutfitLinks } from "@/features/outfits/queries";
import type { Bag, PackingItem, Person } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { SHELF } from "../drop";
import { filterByWho, inNoBag, progress } from "../group";
import { looksInBag, looksWearing } from "../looks";
import { usePacking } from "../selection";
import { findThings, isDraft } from "../typing";
import { IN_BAG, Piles, Spread } from "./bag-inside";
import { Drawn } from "./drawn";
import { SlideGhost, useFirstTime } from "./first-time";
import { HoldToEdit } from "./hold-to-edit";
import { LookFigure } from "./look-figure";
import { marksIn } from "./owners";
import { MOST_PILES, packedOf } from "./packed";
import { openCase } from "./pictures";
import { isPiled, pileNamed, pileOf, pilesOf } from "./piles";
import styles from "./room.module.css";
import { RoomPicture } from "./room-picture";
import { StandingBag } from "./standing-bag";
import { Offer, TypeIn } from "./type-in";
import { useTap } from "./use-tap";
import type { Typing } from "./use-typing";
import { useRoom } from "./view-state";

const LEFT = "left";

/** From this many things on, one tap can put them all in. */
const WORTH_ONE_TAP = 3;

const LONG_WORD = /\S{10}/;

/**
 * One bag, open on the bed. What is packed lies in it, the looks it holds are
 * in the lid, and what is still to pack waits on the shelf. A tap moves a
 * thing between the two, and so does carrying it there. A full bag shows
 * piles, and a tap on one spreads it out in its place.
 */
export function OpenBag({
  bag,
  people,
  links,
  days,
  typing,
  leftBehind,
  onEdit,
}: {
  bag: Bag;
  people: Person[];
  links: OutfitLinks;
  /** The day each look is first worn. */
  days: Record<string, string>;
  typing: Typing;
  /** On the way home: things that were never ticked on the way there. */
  leftBehind: ReadonlySet<string>;
  onEdit: (id: string) => void;
}) {
  const { items: all, bags, leg, tick, tickAll, putIn } = usePacking();
  const { state, go } = useRoom();
  const tap = useTap();
  const [lookId, setLookId] = useState<string | null>(null);
  const scene = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);

  const items = filterByWho(all, state.who);
  const mine = items.filter((item) => item.bag_id === bag.id);
  const packed = packedOf(mine, bag.id, leg);
  // What was in the bag on arrival is simply there; what goes in later lands.
  const [there] = useState(() => new Set(packed.map((item) => item.id)));

  const looks = looksInBag(bag.id, all, links);
  const look = looks.find((one) => one.id === lookId);
  const inLook = new Set(
    links.items
      .filter((link) => link.outfit_id === look?.id)
      .map((link) => link.packing_item_id),
  );
  // A look needs all of its pieces, so a chosen one shows what is missing in
  // any bag. Otherwise it is this bag's things, then the ones in no bag that
  // could be this bag's owner's.
  const { finding } = typing;
  const found = new Set(findThings(all, finding ?? "").map(({ id }) => id));
  const isMeant = (item: PackingItem) => !finding || found.has(item.id);
  const piles = pilesOf(packed, MOST_PILES);
  const [piled, setPiled] = useState(() => isPiled(packed.length, false));
  if (isPiled(packed.length, piled) !== piled) setPiled(!piled);
  // A chosen look or what is typed is looked for in the whole bag.
  const pile = look || finding ? null : pileNamed(state.pile, piles);
  const isOnPile = (item: PackingItem) =>
    !pile || pile.kinds.includes(pileOf(item));
  // What was typed or bought since the bag was opened comes first, where it
  // was typed.
  const [known] = useState(() => new Set(all.map((item) => item.id)));
  const newFirst = (some: PackingItem[]) => [
    ...some.filter((item) => !known.has(item.id)).reverse(),
    ...some.filter((item) => known.has(item.id)),
  ];
  const left = look
    ? all.filter((item) => look.missing.includes(item.id))
    : newFirst(
        mine.filter(
          (item) =>
            !item.packed &&
            isMeant(item) &&
            (isOnPile(item) || !known.has(item.id)),
        ),
      );
  const loose = look
    ? []
    : inNoBag(items, bags).filter(
        (item) =>
          !item.packed &&
          isMeant(item) &&
          isOnPile(item) &&
          (!bag.person_id ||
            !item.person_id ||
            item.person_id === bag.person_id),
      );
  // What is typed can be in another bag already.
  const elsewhere = finding
    ? all.flatMap((item) => {
        const at = bags.find(({ id }) => id === item.bag_id && id !== bag.id);
        return at && found.has(item.id) ? [{ item, at }] : [];
      })
    : [];

  // Only when it is in here do the others make way for what is typed.
  const seek = finding && packed.some(isMeant);
  // What the bag shows on its own, in place of everything in it.
  const only = look
    ? packed.filter((item) => inLook.has(item.id))
    : pile
      ? pile.items
      : seek
        ? packed.filter(isMeant)
        : null;
  const marks = marksIn(bag, people);

  const forLook = (item: PackingItem) => {
    const [first, ...more] = looksWearing(item.id, links);
    return more.length > 0 ? `${first.name} +${more.length}` : first?.name;
  };
  const shelfPiece = (item: PackingItem) => (
    <HoldToEdit
      key={item.id}
      onEdit={() => onEdit(item.id)}
      className={cn(isDraft(item.id) && "pointer-events-none animate-land")}
    >
      <DragPiece
        id={item.id}
        type={LEFT}
        className="lg:w-full"
        onActivate={() =>
          tap(() =>
            // A look's piece can be meant for another bag, and stays with it.
            bags.some((one) => one.id === item.bag_id)
              ? tick(item.id, true)
              : putIn(item.id, bag.id),
          )
        }
      >
        <ShelfThing
          name={item.name}
          forLook={forLook(item)}
          // Wide enough for "Toothbrush" on one line, and nearly for longer
          // words, which are set a little smaller.
          className={cn(
            "max-lg:w-17!",
            LONG_WORD.test(item.name) &&
              "tracking-tight hyphens-auto max-lg:text-[11px]!",
          )}
        >
          <Drawn item={item} />
        </ShelfThing>
        {leftBehind.has(item.id) && (
          <span className="block max-w-17 text-center text-[11px] leading-3.5 text-muted-foreground lg:max-w-none">
            Left at home?
          </span>
        )}
      </DragPiece>
    </HoldToEdit>
  );

  const picture = openCase(bag.color);
  // The count is of what is shown: a look's things wherever they are packed.
  const count = progress(
    look
      ? all.filter((item) => inLook.has(item.id))
      : pile
        ? mine.filter(isOnPile)
        : mine,
  );
  const others = bags.filter((one) => one.id !== bag.id);

  const waits = [...left, ...loose];
  const showAll = () => {
    setLookId(null);
    if (pile) go({ pile: null });
  };
  const [ghost, endGhost] = useFirstTime("slide-to-pack", waits.length > 0);

  return (
    <div
      ref={scene}
      className={styles.scene}
      data-foot={typing.open ? "typing" : "shelf"}
    >
      <RoomPicture />
      <div className={styles.stage}>
        <div className={styles.case}>
          <picture>
            <source media="(min-width: 64rem)" srcSet={picture.wide.src} />
            <img src={picture.tall.src} alt="" draggable={false} />
          </picture>
          {looks.length > 0 && (
            <LookRow className={styles.lid}>
              {looks.map((one) => {
                const outfit = links.outfits.find(({ id }) => id === one.id);
                if (!outfit) return null;
                return (
                  <LookCard
                    key={one.id}
                    name={one.name}
                    toPack={one.missing.length}
                    chosen={one.id === look?.id}
                    onClick={() =>
                      setLookId((now) => (now === one.id ? null : one.id))
                    }
                  >
                    {days[one.id] && (
                      <span className={styles.lookDay}>{days[one.id]}</span>
                    )}
                    <LookFigure
                      outfit={outfit}
                      items={all}
                      links={links}
                      people={people}
                    />
                  </LookCard>
                );
              })}
            </LookRow>
          )}
          <DropTarget
            id={bag.id}
            accepts={[LEFT]}
            draws
            className={styles.inside}
          >
            <span data-bag className="absolute inset-0 -z-10" />
            {(pile || look) && (
              // The bag around the pile. The strip has the same way back.
              <button
                type="button"
                tabIndex={-1}
                aria-hidden
                className="absolute inset-0"
                onClick={showAll}
              />
            )}
            {(only ?? packed).length === 0 && (
              <p className="pointer-events-none relative grid size-full place-items-center">
                <span
                  className={cn(
                    frost("words"),
                    "max-w-[80%] rounded-xl px-3 py-1.5 text-center text-sm font-semibold",
                  )}
                >
                  {look
                    ? `Nothing for ${look.name} is in here`
                    : pile
                      ? `No ${pile.label.toLowerCase()} in here now`
                      : "Nothing in this bag yet"}
                  {waits.length > 0 && ". Tap a thing to put it in."}
                </span>
              </p>
            )}
          </DropTarget>
          {piled && !only ? (
            <Piles
              piles={piles}
              marks={marks}
              onOpen={(pile) => go({ pile }, { push: true })}
            />
          ) : (
            <Spread
              things={only ?? packed}
              there={there}
              marks={marks}
              onEdit={onEdit}
              onMore={() => go({ view: "list" })}
            />
          )}
        </div>
      </div>

      {others.length > 0 && (
        <div className={styles.others}>
          {others.map((other) => {
            const { packed, total } = progress(
              all.filter((item) => item.bag_id === other.id),
            );
            return (
              <DropTarget key={other.id} id={other.id} className="rounded-2xl">
                <StandingBag
                  bag={other}
                  height={72}
                  packed={packed}
                  total={total}
                  onClick={() => go({ bag: other.id })}
                />
              </DropTarget>
            );
          })}
        </div>
      )}

      <DropTarget
        id={SHELF}
        accepts={[IN_BAG]}
        draws
        className={cn(styles.shelf, "rounded-[22px]")}
      >
        <PackShelf
          className="h-full"
          count={
            <div className="grid grid-cols-[minmax(0,1fr)] gap-3.5">
              <div
                className={cn(
                  // Under the count on a computer, where the count is a heading.
                  "flex items-center gap-3 lg:grid lg:gap-1",
                  typing.open && "max-lg:hidden",
                )}
              >
                <PackCount
                  {...count}
                  where={leg === "home" ? "to go home" : undefined}
                  className="min-w-0 flex-1"
                />
                {left.length >= WORTH_ONE_TAP && !look && !finding && (
                  <button
                    type="button"
                    aria-label={`Pack all ${left.length} in ${bag.name}`}
                    className="-my-3 min-h-11 shrink-0 cursor-pointer lg:my-0 lg:-mb-3 lg:justify-self-end rounded-full px-1 text-sm font-bold underline underline-offset-4 hover:bg-foreground/5"
                    onClick={() =>
                      tickAll(
                        left.map((item) => item.id),
                        bag.name,
                      )
                    }
                  >
                    Pack all
                  </button>
                )}
              </div>
              <TypeIn
                typing={typing}
                into={bag.name}
                field={field}
                // A look on show hides the rest of the shelf.
                onFocus={() => setLookId(null)}
                onClose={() => typing.setOpen(false)}
                className={cn(!typing.open && "max-lg:hidden")}
              />
            </div>
          }
        >
          {!typing.open && (
            <button
              type="button"
              aria-label={`Add to ${bag.name}`}
              className="shrink-0 cursor-pointer self-start lg:hidden"
              onClick={() => {
                // A phone only brings up its keyboard for a field that takes
                // the cursor while the finger is still tapping.
                flushSync(() => typing.setOpen(true));
                field.current?.focus();
              }}
            >
              <ShelfThing name="Add" className={cn(styles.addTile, "w-17!")}>
                <Plus className="size-6" />
              </ShelfThing>
            </button>
          )}
          {left.map((item, at) => (
            <Tile key={item.id} first={at === 0}>
              {shelfPiece(item)}
            </Tile>
          ))}
          {loose.length > 0 && (
            <span className={styles.divide}>No bag yet</span>
          )}
          {loose.map((item, at) => (
            <Tile key={item.id} first={at === 0 && left.length === 0}>
              {shelfPiece(item)}
            </Tile>
          ))}
          {elsewhere.map(({ item, at }) => (
            <button
              key={item.id}
              type="button"
              aria-label={`${item.name} is in ${at.name}. Open it`}
              className="shrink-0 cursor-pointer self-start"
              onClick={() => go({ bag: at.id })}
            >
              <ShelfThing name={item.name} className="max-lg:w-17! lg:w-full!">
                <Drawn item={item} />
              </ShelfThing>
              <span className="block max-w-17 truncate text-center text-[11px] leading-4 text-muted-foreground lg:max-w-none">
                {at.name}
              </span>
            </button>
          ))}
          {typing.offers.map((name) => (
            <Offer
              key={name}
              name={name}
              onAdd={() => typing.add(name)}
              className="max-lg:w-17! lg:w-full!"
            />
          ))}
        </PackShelf>
      </DropTarget>
      {ghost && waits[0] && (
        <SlideGhost item={waits[0]} room={scene} onEnd={endGhost} />
      )}
    </div>
  );
}

/** One place on the shelf. The first one shows how to slide. */
function Tile({ first, children }: { first: boolean; children: ReactNode }) {
  return (
    <span className="contents" data-first={first ? "" : undefined}>
      {children}
    </span>
  );
}
