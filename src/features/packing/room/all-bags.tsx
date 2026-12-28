"use client";

import { Check } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { BagCount, frost, PackCount, PackShelf } from "@/components/kit/day";
import { DragPiece, DropTarget } from "@/components/kit/motion";
import type { PackingItem, Person } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { AddBag } from "../bag-sheet";
import { filterByWho, inNoBag, progress } from "../group";
import { usePacking } from "../selection";
import { HoldToEdit } from "./hold-to-edit";
import styles from "./room.module.css";
import { RoomPicture } from "./room-picture";
import { standsAs } from "./standing";
import { artFor } from "./thing-art";
import { useTap } from "./use-tap";
import { useRoom } from "./view-state";

/**
 * Every bag standing on the bed, and the things that are in none of them laid
 * out on the quilt. A tap on a bag opens it. A tap on a thing ticks it, and
 * carrying it to a bag packs it there.
 */
export function AllBags({
  people,
  onEdit,
  empty,
  offer,
  children,
}: {
  people: Person[];
  onEdit: (id: string) => void;
  /** What stands here while nothing is on the list. */
  empty: ReactNode;
  offer?: ReactNode;
  children?: ReactNode;
}) {
  const { items: all, bags, leg, tick } = usePacking();
  const { state, go } = useRoom();
  const tap = useTap();
  const items = filterByWho(all, state.who);
  const loose = inNoBag(items, bags);

  return (
    <div className={styles.bed} data-foot="count">
      <RoomPicture bags />
      {bags.length > 0 && (
        <div className={styles.standing}>
          {bags.map((bag) => {
            const inside = progress(items.filter((i) => i.bag_id === bag.id));
            return (
              <DropTarget
                key={bag.id}
                id={bag.id}
                className="shrink-0 rounded-2xl"
              >
                <BagCount
                  bag={standsAs(bag)}
                  name={bag.name}
                  packed={inside.packed}
                  total={inside.total}
                  onClick={() => go({ bag: bag.id }, { push: true })}
                />
              </DropTarget>
            );
          })}
        </div>
      )}

      <div className="mt-8 mb-4 flex min-h-11 items-center justify-between gap-3">
        <h2 className="min-w-0 font-display text-3xl leading-9">
          {bags.length === 0
            ? "No bags yet"
            : loose.length > 0
              ? "No bag yet"
              : "Everything has a bag"}
        </h2>
        <AddBag people={people} />
      </div>

      {offer}
      {all.length === 0 && empty}
      <ul className={styles.quilt}>
        {loose.map((item) => (
          <li key={item.id}>
            <Loose
              item={item}
              onEdit={() => onEdit(item.id)}
              onTap={() => tap(() => tick(item.id, !item.packed))}
            />
          </li>
        ))}
      </ul>
      {children}

      <div className={styles.foot}>
        <PackShelf
          count={
            <PackCount
              {...progress(items)}
              where={leg === "home" ? "to go home" : undefined}
            />
          }
        />
      </div>
    </div>
  );
}

/** The most room a thing has on the quilt. */
const LARGEST = { w: 84, h: 68 };

/** One thing on the quilt. It keeps its place when it is ticked. */
function Loose({
  item,
  onTap,
  onEdit,
}: {
  item: PackingItem;
  onTap: () => void;
  onEdit: () => void;
}) {
  const { picture, w, h } = artFor(item);
  const by = Math.min(1, LARGEST.w / w, LARGEST.h / h);
  return (
    <HoldToEdit onEdit={onEdit} className={styles.loose}>
      <DragPiece
        id={item.id}
        lift="hold"
        aria-pressed={item.packed}
        aria-label={`${item.name}, ${item.packed ? "packed" : "still to pack"}, in no bag`}
        onActivate={onTap}
      >
        <span
          className={styles.looseThing}
          style={{ "--w": w * by, "--h": h * by, "--turn": 0 } as CSSProperties}
        >
          <span className={cn(styles.drawn, item.packed && "opacity-60")}>
            {picture}
          </span>
          {item.packed && (
            <span className="absolute top-0 left-[calc(50%+1.25rem)] grid size-5.5 animate-land place-items-center rounded-full bg-brand text-brand-foreground ring-2 ring-white">
              <Check className="size-3.5" strokeWidth={3.5} aria-hidden />
            </span>
          )}
        </span>
        <span className={cn(frost("words"), styles.looseName)}>
          {item.name}
        </span>
      </DragPiece>
    </HoldToEdit>
  );
}
