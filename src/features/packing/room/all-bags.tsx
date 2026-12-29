"use client";

import type { CSSProperties, ReactNode } from "react";
import { frost, PackCount, PackShelf } from "@/components/kit/day";
import { DragPiece, DropTarget } from "@/components/kit/motion";
import type { PackingItem, Person } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { AddBag } from "../bag-sheet";
import { bagOwner } from "../bags";
import { filterByWho, inNoBag, progress } from "../group";
import { usePacking } from "../selection";
import { HoldToEdit } from "./hold-to-edit";
import { OwnerLabel } from "./owner-label";
import { type OwnerMark, ownerMarks } from "./owners";
import styles from "./room.module.css";
import { RoomPicture } from "./room-picture";
import { StandingBag } from "./standing-bag";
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
  const marks =
    people.length > 1 && state.who === "all" ? ownerMarks(people) : null;

  return (
    <div className={styles.bed} data-foot="count">
      <RoomPicture bags />
      {bags.length > 0 && (
        <div className={styles.standing}>
          {bags.map((bag) => {
            const inside = progress(items.filter((i) => i.bag_id === bag.id));
            return (
              <DropTarget key={bag.id} id={bag.id} className="rounded-2xl">
                <StandingBag
                  bag={bag}
                  height={96}
                  owner={
                    people.length > 1
                      ? (bagOwner(bag, people) ?? "Shared")
                      : undefined
                  }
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
              ? `${loose.length} in no bag`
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
              mark={marks?.get(item.person_id ?? "")}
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
  mark,
  onTap,
  onEdit,
}: {
  item: PackingItem;
  /** Whose it is, where the things of several people lie together. */
  mark?: OwnerMark;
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
        aria-label={[
          item.name,
          mark?.name,
          item.packed ? "packed" : "still to pack",
          "in no bag",
        ]
          .filter(Boolean)
          .join(", ")}
        onActivate={onTap}
      >
        <span
          className={styles.looseThing}
          style={{ "--w": w * by, "--h": h * by, "--turn": 0 } as CSSProperties}
        >
          <span className={cn(styles.drawn, item.packed && "opacity-40")}>
            {picture}
          </span>
          <OwnerLabel mark={mark} />
        </span>
        <span
          className={cn(
            frost("words"),
            styles.looseName,
            item.packed && "text-muted-foreground line-through",
          )}
        >
          {item.name}
        </span>
      </DragPiece>
    </HoldToEdit>
  );
}
