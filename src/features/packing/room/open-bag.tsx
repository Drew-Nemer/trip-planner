"use client";

import { type CSSProperties, useMemo, useState } from "react";
import {
  BagCount,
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
import { HoldToEdit } from "./hold-to-edit";
import { LookFigure } from "./look-figure";
import { lieIn, packedOf, TALL, WIDE } from "./packed";
import { openCase } from "./pictures";
import styles from "./room.module.css";
import { RoomPicture } from "./room-picture";
import { standsAs } from "./standing";
import { artFor } from "./thing-art";
import { useTap } from "./use-tap";
import { useRoom } from "./view-state";

const IN_BAG = "in";
const LEFT = "left";

const LONG_WORD = /\S{10}/;

/**
 * One bag, open on the bed. What is packed lies in it, the looks it holds are
 * in the lid, and what is still to pack waits on the shelf. A tap moves a
 * thing between the two, and so does carrying it there.
 */
export function OpenBag({
  bag,
  people,
  links,
  onEdit,
}: {
  bag: Bag;
  people: Person[];
  links: OutfitLinks;
  onEdit: (id: string) => void;
}) {
  const { items: all, bags, leg, tick, putIn } = usePacking();
  const { state, go } = useRoom();
  const tap = useTap();
  const [lookId, setLookId] = useState<string | null>(null);

  const items = filterByWho(all, state.who);
  const mine = items.filter((item) => item.bag_id === bag.id);
  const packed = packedOf(mine, bag.id, leg);
  // What was in the bag on arrival is simply there; what goes in later lands.
  const [there] = useState(() => new Set(packed.map((item) => item.id)));

  // Unfinished looks first, in the order they had when the bag was opened: a
  // card stays where it is while its last piece goes in or comes out.
  const holds = looksInBag(bag.id, all, links);
  const [order] = useState(() => holds.map((one) => one.id));
  const rank = (id: string) =>
    order.includes(id) ? order.indexOf(id) : order.length;
  const looks = [...holds].sort((a, b) => rank(a.id) - rank(b.id));
  const look = looks.find((one) => one.id === lookId);
  const inLook = new Set(
    links.items
      .filter((link) => link.outfit_id === look?.id)
      .map((link) => link.packing_item_id),
  );
  // A look needs all of its pieces, so a chosen one shows what is missing in
  // any bag. Otherwise it is this bag's things, then the ones in no bag that
  // could be this bag's owner's.
  const left = look
    ? all.filter((item) => look.missing.includes(item.id))
    : mine.filter((item) => !item.packed);
  const loose = look
    ? []
    : inNoBag(items, bags).filter(
        (item) =>
          !item.packed &&
          (!bag.person_id ||
            !item.person_id ||
            item.person_id === bag.person_id),
      );

  const art = new Map(packed.map((item) => [item.id, artFor(item)]));
  const key = packed.map((item) => item.id).join();
  // biome-ignore lint/correctness/useExhaustiveDependencies: where things lie only depends on which things there are
  const { tall, wide } = useMemo(
    () => ({ tall: lieIn(TALL, packed), wide: lieIn(WIDE, packed) }),
    [key],
  );
  const wideSpots = new Map(wide.spots.map((spot) => [spot.id, spot]));

  const forLook = (item: PackingItem) => {
    const [first, ...more] = looksWearing(item.id, links);
    return more.length > 0 ? `${first.name} +${more.length}` : first?.name;
  };
  const shelfPiece = (item: PackingItem) => (
    <HoldToEdit key={item.id} onEdit={() => onEdit(item.id)}>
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
      </DragPiece>
    </HoldToEdit>
  );

  const picture = openCase(bag.color);
  const count = progress(mine);
  const others = bags.filter((one) => one.id !== bag.id);

  return (
    <div className={styles.scene} data-foot="shelf">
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
          <DropTarget id={bag.id} accepts={[LEFT]} className={styles.inside}>
            {packed.length === 0 && (
              <p className="grid size-full place-items-center">
                <span
                  className={cn(
                    frost("words"),
                    "max-w-[80%] rounded-xl px-3 py-1.5 text-center text-sm font-semibold",
                  )}
                >
                  {left.length + loose.length > 0
                    ? "Nothing in it yet. Tap a thing below to put it in."
                    : "Nothing in it yet"}
                </span>
              </p>
            )}
          </DropTarget>
          {tall.spots.map((spot) => {
            const item = packed.find(({ id }) => id === spot.id);
            if (!item) return null;
            const away = look && !inLook.has(item.id);
            const on = wideSpots.get(spot.id) ?? spot;
            return (
              <HoldToEdit
                key={spot.id}
                onEdit={() => onEdit(spot.id)}
                className={cn(
                  styles.lying,
                  "transition-opacity",
                  away && "pointer-events-none opacity-15",
                )}
                style={
                  {
                    "--row": spot.row,
                    "--x": spot.x,
                    "--y": spot.y,
                    "--w": spot.w,
                    "--h": spot.h,
                    "--turn": spot.turn,
                    "--wide-x": on.x,
                    "--wide-y": on.y,
                    "--wide-w": on.w,
                    "--wide-h": on.h,
                  } as CSSProperties
                }
              >
                <DragPiece
                  id={item.id}
                  type={IN_BAG}
                  axis="none"
                  aria-label={`${item.name}, packed. Take it out`}
                  onActivate={() => tap(() => tick(item.id, false))}
                >
                  <span
                    className={cn(
                      "block size-full",
                      !there.has(item.id) && "animate-land",
                    )}
                  >
                    <span className={styles.drawn}>
                      {art.get(item.id)?.picture}
                    </span>
                  </span>
                  <span
                    aria-hidden
                    className={cn(frost("words"), styles.nameTag)}
                  >
                    {item.name}
                  </span>
                </DragPiece>
              </HoldToEdit>
            );
          })}
          {tall.hidden.length > 0 && (
            <button
              type="button"
              className={cn(
                frost("words"),
                styles.more,
                "z-10 min-h-9 cursor-pointer rounded-full px-3 text-sm font-bold",
              )}
              onClick={() => go({ view: "list" })}
            >
              +{tall.hidden.length} more
            </button>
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
                <BagCount
                  bag={standsAs(other)}
                  name={other.name}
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
        className={cn(styles.shelf, "rounded-[22px]")}
      >
        <PackShelf
          className="h-full"
          count={
            <PackCount
              {...count}
              where={leg === "home" ? "to go home" : undefined}
            />
          }
        >
          {left.length + loose.length > 0 && (
            <>
              {left.map(shelfPiece)}
              {loose.length > 0 && (
                <span className={styles.divide}>No bag yet</span>
              )}
              {loose.map(shelfPiece)}
            </>
          )}
        </PackShelf>
      </DropTarget>
    </div>
  );
}

function Drawn({ item }: { item: PackingItem }) {
  const { picture, w, h } = artFor(item);
  // As large as fits the tile, in its own shape.
  const by = Math.min(46 / w, 48 / h);
  return (
    <span className="grid" style={{ width: w * by, height: h * by }}>
      {picture}
    </span>
  );
}
