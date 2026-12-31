"use client";

import { Plus } from "lucide-react";
import {
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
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
import type { PackingItem, Person } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import {
  type BagOnTrip,
  goesInBag,
  insideOf,
  isGarmentBag,
  standing,
  withInside,
} from "../bags";
import { IN_BAG, LEFT, SHELF } from "../drop";
import { byWhatItIs, filterByWho, progress } from "../group";
import { looksInBag, looksWearing } from "../looks";
import { usePacking } from "../selection";
import { isDraft, withAmount } from "../typing";
import { AllIn, useCameTrue } from "./all-in";
import { Piles, Spread } from "./bag-inside";
import { BagPicture } from "./bag-picture";
import { Drawn } from "./drawn";
import { SlideGhost, useFirstTime } from "./first-time";
import { InGarmentBag } from "./garment-bag";
import { HoldToEdit } from "./hold-to-edit";
import { LookFigure } from "./look-figure";
import { openSmall } from "./opened";
import { Organizer } from "./organizers";
import { marksIn } from "./owners";
import { BESIDE_COUNT, PackHome, useTimeToPackHome } from "./pack-home";
import {
  besideBags,
  CASE,
  type Floors,
  mostPiles,
  packedOf,
  pileIn,
} from "./packed";
import { openBag } from "./pictures";
import { isPiled, pileNamed, pileOf, pilesOf } from "./piles";
import styles from "./room.module.css";
import { RoomPicture } from "./room-picture";
import { StandingBag } from "./standing-bag";
import { Finds, TypeIn } from "./type-in";
import { useTap } from "./use-tap";
import { isAimed, type Typing } from "./use-typing";
import { useRoom } from "./view-state";
import { isDone, placeIn, waitsFor } from "./where";

/** From this many things on, one tap can put them all in. */
const WORTH_ONE_TAP = 3;

const LONG_WORD = /\S{10}/;

/**
 * One bag, open on the bed. What is packed lies in it, the looks it holds are
 * in the lid, and what is still to pack waits on the shelf. A tap moves a
 * thing between the two, and so does carrying it there. A full bag shows
 * piles, and a tap on one spreads it out in its place. The small bags in it
 * lie in front, and one of those opens over the bag it lies in.
 */
export function OpenBag({
  bag,
  people,
  links,
  days,
  typing,
  leftBehind,
  onEdit,
  more,
}: {
  bag: BagOnTrip;
  people: Person[];
  links: OutfitLinks;
  /** The day each look is first worn. */
  days: Record<string, string>;
  typing: Typing;
  /** On the way home: things that were never ticked on the way there. */
  leftBehind: ReadonlySet<string>;
  onEdit: (id: string) => void;
  /** What to add, under the line while nothing is typed. */
  more: ReactNode;
}) {
  const {
    items: everything,
    asItLay,
    wearing,
    bags,
    leg,
    tick,
    tickAll,
    putIn,
  } = usePacking();
  // What someone has on when they leave has no place in a bag.
  const all = everything.filter(({ id }) => !wearing.has(id));
  const { state, go } = useRoom();
  const tap = useTap();
  const [lookId, setLookId] = useState<string | null>(null);
  const scene = useRef<HTMLDivElement>(null);

  const small = openSmall(bag);
  const hangs = isGarmentBag(bag);
  const around = bags.find((one) => one.id === bag.inside) ?? null;
  const organizers = insideOf(bags, bag.id);
  const within = withInside(bags, bag.id);
  const isIn = (item: PackingItem) => within.has(item.bag_id ?? "");

  const items = filterByWho(all, state.who);
  const mine = items.filter(isIn);
  // What lies in the bag itself, and with it what is in the small bags.
  const packed = packedOf(
    mine.filter((item) => item.bag_id === bag.id),
    leg,
  );
  const packedAnywhere = packedOf(mine, leg);
  // What was in the bag on arrival is simply there; what goes in later lands.
  const [there] = useState(
    () => new Set(packedAnywhere.map((item) => item.id)),
  );

  // Only the lid of a case has room for them.
  const looks = small || hangs ? [] : looksInBag(within, all, links);
  // Adding is about the whole bag.
  const look = typing.open ? undefined : looks.find(({ id }) => id === lookId);
  const inLook = new Set(
    links.items
      .filter((link) => link.outfit_id === look?.id)
      .map((link) => link.packing_item_id),
  );
  // A look needs all of its pieces, so a chosen one shows what is missing in
  // any bag. Otherwise it is this bag's things, then the ones in no bag that
  // could be this bag's owner's.
  const { finding } = typing;
  const found = new Set(typing.found.map(({ id }) => id));
  const isMeant = (item: PackingItem) => !finding || found.has(item.id);
  const piles = hangs ? [] : pilesOf(packed, mostPiles(organizers.length));
  const [piled, setPiled] = useState(() => isPiled(piles));
  if (isPiled(piles, piled) !== piled) setPiled(!piled);
  // A chosen look or what is typed is looked for in the whole bag.
  const pile = look || finding || hangs ? null : pileNamed(state.pile, piles);
  const isOnPile = (item: PackingItem) =>
    !pile || (item.bag_id === bag.id && pile.kinds.includes(pileOf(item)));
  // What was typed or bought since the bag was opened comes first, where it
  // was typed.
  const [known] = useState(() => new Set(all.map((item) => item.id)));
  const newFirst = (some: PackingItem[]) => [
    ...some.filter((item) => !known.has(item.id)).reverse(),
    ...some.filter((item) => known.has(item.id)).sort(byWhatItIs),
  ];
  type Lay = (item: PackingItem) => PackingItem;
  const leftOf = (lay: Lay) =>
    look
      ? all.filter(
          (item) =>
            look.missing.includes(item.id) ||
            (inLook.has(item.id) && !lay(item).packed),
        )
      : newFirst(
          items.filter((item) => {
            const was = lay(item);
            return (
              isIn(was) && !was.packed && (isOnPile(was) || !known.has(was.id))
            );
          }),
        );
  const left = leftOf((item) => item);
  const placeFor = placeIn(bag, bags);
  const goingHome = useTimeToPackHome();
  const looseOf = (lay: Lay) =>
    look
      ? []
      : items
          .filter((item) => waitsFor(bag, [lay(item)], bags).length > 0)
          .filter((item) => !pile || pile.kinds.includes(pileOf(item)))
          // What is ticked already only needs a bag, so it comes last.
          .sort(
            (a, b) =>
              Number(lay(a).packed) - Number(lay(b).packed) || byWhatItIs(a, b),
          );
  const loose = looseOf((item) => item);
  // One that is ticked already is no more to pack. It only has no bag.
  const toPack = loose.filter((item) => !item.packed);
  // Only when it is in here do the others make way for what is typed.
  const seek = finding && packedAnywhere.some(isMeant);
  // What the bag shows on its own, in place of everything in it.
  const only = look
    ? packedAnywhere.filter((item) => inLook.has(item.id))
    : pile
      ? pile.items
      : seek
        ? packedAnywhere.filter(isMeant)
        : null;
  const marks = marksIn(bag, people);

  const forLook = (item: PackingItem) => {
    const [first, ...more] = looksWearing(item.id, links);
    return more.length > 0 ? `${first.name} +${more.length}` : first?.name;
  };
  const shelfFace = (item: PackingItem, goesIn?: BagOnTrip) => (
    <ShelfThing
      name={withAmount(item)}
      forLook={forLook(item)}
      // Wide enough for "Toothbrush" on one line, and nearly for longer
      // words, which are set a little smaller.
      className={cn(
        "max-lg:w-17!",
        LONG_WORD.test(item.name) &&
          "tracking-tight hyphens-auto max-lg:text-[11px]!",
        // As on the page of all bags: packed, and only its bag is open.
        item.packed && "line-through *:first:opacity-40",
      )}
    >
      <Drawn item={item} />
      {goesIn && (
        // On a computer there is room to say which small bag it goes in.
        <span className={styles.goesIn}>
          <BagPicture bag={goesIn} height={18} />
        </span>
      )}
    </ShelfThing>
  );
  const shelfPiece = (item: PackingItem) => {
    // A look's piece can be meant for another bag, and stays with it.
    const meant = bags.find((one) => one.id === item.bag_id) ?? null;
    const to = meant ?? placeFor(item);
    const goesIn = organizers.find((one) => one.id === to.id);
    return (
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
            tap(() => (meant ? tick(item.id, true) : putIn(item.id, to.id)))
          }
        >
          {shelfFace(item, goesIn)}
          {item.packed && <span className="sr-only">packed, no bag yet</span>}
          {leftBehind.has(item.id) && (
            <span className="block max-w-17 text-center text-[11px] leading-3.5 text-muted-foreground lg:max-w-none">
              Left at home?
            </span>
          )}
        </DragPiece>
      </HoldToEdit>
    );
  };

  // The count is of what is shown: a look's things wherever they are packed,
  // and what waits on the shelf for a bag.
  const count = progress(
    look
      ? all.filter((item) => inLook.has(item.id))
      : [...(pile ? mine.filter(isOnPile) : mine), ...toPack],
  );
  const done = isDone(bag, items, bags);
  const isNews = useCameTrue(done);
  // Over the bag it lies in there is nothing else to look at.
  const others = around
    ? []
    : standing(bags).filter((one) => one.id !== bag.id);

  // The small bags lie in front. They make way for a pile, a look or a find.
  const lying = only ?? packed;
  const inFront = only ? [] : organizers;
  const floors: Floors = small
    ? { tall: small.floor, wide: small.floor }
    : CASE;
  const isInPiles = piled && !only;
  const beside = (floor: Floors["tall"]) =>
    isInPiles
      ? { floor, organizers: pileIn(floor, piles, inFront.length).organizers }
      : besideBags(floor, lying.length, inFront.length);
  const tall = beside(floors.tall);
  const wide = beside(floors.wide);

  const waits = [...left, ...loose];
  // What just went in leaves its place on the shelf empty for a moment, so
  // that the next tap still finds the next thing where it was.
  const waiting = new Set(waits);
  const leftPlaces = leftOf(asItLay);
  const loosePlaces = looseOf(asItLay);
  const place = (item: PackingItem) => (
    <Tile key={item.id} first={item === waits[0]}>
      {waiting.has(item) ? (
        shelfPiece(item)
      ) : (
        <span data-gap aria-hidden className="opacity-0 lg:w-full">
          {shelfFace(item)}
        </span>
      )}
    </Tile>
  );
  const showAll = () => {
    setLookId(null);
    if (pile) go({ pile: null });
  };
  const close = () => around && go({ bag: around.id });
  const pull = useSwipeDown(around && close);
  useEscape(pile || look ? showAll : around && close);
  const [ghost, endGhost] = useFirstTime("slide-to-pack", waits.length > 0);

  return (
    <div
      ref={scene}
      className={styles.scene}
      data-foot={typing.open ? "typing" : "shelf"}
      data-leg={leg}
      // With room for the small bags on offer: see `AddMore`.
      data-sorts={goesInBag(bag) || leg === "home" ? undefined : ""}
    >
      {around ? <Behind bag={around} /> : <RoomPicture />}
      <div className={styles.stage} {...pull}>
        {around && (
          // Beside the small bag. The strip has the same way back.
          <button
            type="button"
            tabIndex={-1}
            aria-hidden
            data-beside
            className={styles.beside}
            onClick={close}
          />
        )}
        <div
          className={cn(
            styles.case,
            small && styles.small,
            hangs && styles.garmentBag,
          )}
          style={
            small
              ? ({
                  "--floor-x": small.inside.x,
                  "--floor-y": small.inside.y,
                  "--floor-w": small.inside.w,
                  "--floor-h": small.inside.h,
                } as CSSProperties)
              : undefined
          }
        >
          {small ? (
            <>
              {/* biome-ignore lint/performance/noImgElement: a drawing that ships with the app */}
              <img src={small.back.src} alt="" draggable={false} />
              <span
                className={styles.body}
                style={
                  {
                    "--x": small.body.x,
                    "--y": small.body.y,
                    "--w": small.body.w,
                    "--h": small.body.h,
                  } as CSSProperties
                }
              />
            </>
          ) : (
            <OpenCase bag={bag} />
          )}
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
                    onClick={() => {
                      if (typing.open) typing.stop();
                      setLookId((now) => (now === one.id ? null : one.id));
                    }}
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
            <span
              data-bag={
                organizers.some((one) => isAimed(typing, one)) ? undefined : ""
              }
              className="absolute inset-0 -z-10"
            />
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
            {lying.length === 0 && inFront.length === 0 && (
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
          {hangs ? (
            <InGarmentBag
              things={lying}
              there={there}
              marks={marks}
              onEdit={onEdit}
              onMore={() => go({ view: "list" })}
            />
          ) : isInPiles ? (
            <Piles
              piles={piles}
              floors={floors}
              organizers={inFront.length}
              marks={marks}
              onOpen={(pile) => go({ pile }, { push: true })}
            />
          ) : (
            <Spread
              things={lying}
              floors={{ tall: tall.floor, wide: wide.floor }}
              there={there}
              marks={marks}
              onEdit={onEdit}
              onMore={() => go({ view: "list" })}
            />
          )}
          {inFront.map((one, at) => (
            <Organizer
              key={one.id}
              bag={one}
              tall={tall.organizers[at]}
              wide={wide.organizers[at]}
              {...progress(items.filter((item) => item.bag_id === one.id))}
              aimed={isAimed(typing, one)}
              onOpen={() => go({ bag: one.id }, { push: true })}
            />
          ))}
          {small?.front && (
            // biome-ignore lint/performance/noImgElement: a drawing that ships with the app
            <img
              src={small.front.src}
              alt=""
              draggable={false}
              className={styles.front}
            />
          )}
        </div>
      </div>

      {others.length > 0 && (
        <div className={styles.others}>
          {others.map((other) => {
            const has = withInside(bags, other.id);
            const { packed, total } = progress(
              all.filter((item) => has.has(item.bag_id ?? "")),
            );
            return (
              <DropTarget key={other.id} id={other.id} className="rounded-2xl">
                <StandingBag
                  bag={other}
                  height={72}
                  packed={packed}
                  total={total}
                  done={isDone(other, items, bags)}
                  aimed={isAimed(typing, other)}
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
            <div
              className={cn(
                "grid grid-cols-[minmax(0,1fr)]",
                typing.open ? "gap-2" : "gap-3.5",
              )}
            >
              <div
                className={cn(
                  // Under the count on a computer, where the count is a heading.
                  "flex items-center gap-3 lg:grid lg:gap-1",
                  typing.open && "max-lg:hidden",
                )}
              >
                <PackCount
                  {...count}
                  bagless={loose.length - toPack.length}
                  // A chosen look or a pile is only a part of the bag.
                  allIn={
                    done && !look && !pile ? (
                      <AllIn total={count.total} isNew={isNews} />
                    ) : undefined
                  }
                  where={leg === "home" ? "to go home" : undefined}
                  className="min-w-0 flex-1"
                />
                {goingHome ? (
                  <PackHome />
                ) : left.length >= WORTH_ONE_TAP && !look && !typing.open ? (
                  <button
                    type="button"
                    aria-label={`Pack all ${left.length} in ${bag.name}`}
                    className={BESIDE_COUNT}
                    onClick={() =>
                      tickAll(
                        left.map((item) => item.id),
                        bag.name,
                      )
                    }
                  >
                    Pack all
                  </button>
                ) : null}
              </div>
              <TypeIn
                typing={typing}
                className={cn(!typing.open && "max-lg:hidden")}
              />
              {typing.open &&
                (typing.value.trim() ? <Finds typing={typing} /> : more)}
            </div>
          }
        >
          {small && !typing.open && (
            // In a big one the plus in the strip is as near.
            <button
              type="button"
              aria-label={`Add to ${bag.name}`}
              className="shrink-0 cursor-pointer self-start lg:hidden"
              onClick={typing.start}
            >
              <ShelfThing name="Add" className={cn(styles.addTile, "w-17!")}>
                <Plus className="size-6" />
              </ShelfThing>
            </button>
          )}
          {!finding && leftPlaces.map(place)}
          {!finding && leftPlaces.length > 0 && loosePlaces.length > 0 && (
            <span className={styles.divide}>No bag yet</span>
          )}
          {!finding && loosePlaces.map(place)}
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

/** The open bag itself, in its own color. */
function OpenCase({ bag }: { bag: BagOnTrip }) {
  const { tall, wide } = openBag(bag);
  return (
    <picture>
      <source media="(min-width: 64rem)" srcSet={wide.src} />
      <img src={tall.src} alt="" draggable={false} />
    </picture>
  );
}

/** The bag that an open small one lies in, out of focus. */
function Behind({ bag }: { bag: BagOnTrip }) {
  return (
    <div className={styles.behind} aria-hidden>
      <RoomPicture />
      <div className={styles.stage}>
        <div className={styles.case}>
          <OpenCase bag={bag} />
        </div>
      </div>
    </div>
  );
}

/** How far a finger goes down to put the small bag away. */
const SWIPED = 60;

/** Escape leaves what is open here, once nothing lies over the page. */
function useEscape(onEscape: (() => void) | null) {
  const leave = useEffectEvent(() => onEscape?.());
  useEffect(() => {
    // Heard first: a menu that this closes is gone by the time others hear it.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing) return;
      const isTyping =
        event.target instanceof Element && event.target.closest("input");
      if (!isTyping && !document.querySelector(OVER_THE_PAGE)) leave();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
}
/** A panel, a menu, or a thing in the hand: Escape is for those. */
const OVER_THE_PAGE =
  "dialog[open], [data-radix-popper-content-wrapper], [data-carrying]";

/** A swipe down that starts on none of the things. */
function useSwipeDown(onSwipe: (() => void) | null) {
  const from = useRef<{ x: number; y: number } | null>(null);
  if (!onSwipe) return {};
  return {
    onPointerDown: ({ target, clientX, clientY }: PointerEvent) => {
      const thing =
        target instanceof Element &&
        target.closest("button:not([data-beside])");
      from.current = thing ? null : { x: clientX, y: clientY };
    },
    onPointerUp: ({ clientX, clientY }: PointerEvent) => {
      if (!from.current) return;
      const down = clientY - from.current.y;
      const aside = Math.abs(clientX - from.current.x);
      if (down > SWIPED && down > aside) onSwipe();
      from.current = null;
    },
  };
}
