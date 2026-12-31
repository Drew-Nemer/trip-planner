"use client";

import { type CSSProperties, type ReactNode, useState } from "react";
import { frost, PackCount, PackShelf } from "@/components/kit/day";
import { DragPiece, DropTarget } from "@/components/kit/motion";
import type { PackingItem, Person } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { AddBag } from "../add-bag";
import { bagOwner, goesInBag, standing, withInside } from "../bags";
import { LEFT } from "../drop";
import { filterByWho, inNoBag, layOnQuilt, progress } from "../group";
import { usePacking } from "../selection";
import { withAmount } from "../typing";
import { WORN } from "../wearing";
import { useAdding } from "./adding";
import { HoldToEdit } from "./hold-to-edit";
import { OwnerLabel } from "./owner-label";
import { type OwnerMark, ownerMarks } from "./owners";
import { PackHome } from "./pack-home";
import styles from "./room.module.css";
import { RoomPicture } from "./room-picture";
import { StandingBag } from "./standing-bag";
import { artFor } from "./thing-art";
import { Finds, TypeIn } from "./type-in";
import { useTap } from "./use-tap";
import { isAimed } from "./use-typing";
import { useRoom } from "./view-state";
import { isDone } from "./where";

/**
 * Every bag standing on the bed, and the things that are in none of them laid
 * out on the quilt. A tap on a bag opens it. A tap on a thing ticks it, and
 * carrying it to a bag packs it there.
 */
export function AllBags({
  people,
  me,
  onEdit,
  empty,
  ideas,
  more,
  children,
}: {
  people: Person[];
  /** Whoever uses this phone, whose things lie first. */
  me: string | null;
  onEdit: (id: string) => void;
  /** What stands here while nothing is on the list. */
  empty: ReactNode;
  /** The way to what else to bring, while the list has only begun. */
  ideas: ReactNode;
  /** What to add, under the line while nothing is typed. */
  more: ReactNode;
  children?: ReactNode;
}) {
  const { items: all, asItLay, wearing, bags, leg, tick } = usePacking();
  const { state, go } = useRoom();
  const typing = useAdding();
  const tap = useTap();
  const theirs = filterByWho(all, state.who);
  const items = theirs.filter(({ id }) => !wearing.has(id));
  // What was typed since comes first, clear of the panel it was typed in.
  const [known] = useState(() => new Set(all.map((item) => item.id)));
  const loose = inNoBag(items, bags);
  // One that just went in a bag lies here a moment longer, ticked, so that
  // the next tap still finds the next thing where it was.
  const lying = items.filter((item) => inNoBag([asItLay(item)], bags).length);
  const piles = layOnQuilt(lying, {
    people,
    me,
    isNew: (item) => !known.has(item.id),
  });
  const on = theirs.filter(({ id }) => wearing.has(id));
  if (on.length > 0) piles.push({ key: "worn", label: WORN, items: on });
  const ready = bags.length > 0 ? loose.filter((item) => item.packed) : [];
  const marks =
    people.length > 1 && state.who === "all" ? ownerMarks(people) : null;

  return (
    <div className={styles.bed} data-foot={typing.open ? "typing" : "shelf"}>
      <RoomPicture bags />
      {bags.length > 0 && (
        <div className={styles.standing}>
          {standing(bags).map((bag) => {
            const has = withInside(bags, bag.id);
            const inside = progress(
              items.filter((item) => has.has(item.bag_id ?? "")),
            );
            return (
              <DropTarget
                key={bag.id}
                id={bag.id}
                // Another small bag only goes in a big one.
                accepts={goesInBag(bag) ? [LEFT] : undefined}
                className="rounded-2xl"
              >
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
                  done={isDone(bag, items, bags)}
                  aimed={isAimed(typing, bag)}
                  movable={goesInBag(bag)}
                  onClick={() => go({ bag: bag.id }, { push: true })}
                />
              </DropTarget>
            );
          })}
        </div>
      )}

      {all.length === 0 && !typing.open ? (
        empty
      ) : (
        <div className="mt-8 mb-4 flex min-h-11 items-center justify-between gap-3">
          <h2 className="min-w-0 font-display text-3xl leading-9 max-sm:text-2xl max-sm:leading-7">
            {bags.length === 0
              ? "No bags yet"
              : loose.length > 0
                ? `${loose.length} without a bag`
                : all.length > 0
                  ? "Everything has a bag"
                  : "Nothing to pack yet"}
          </h2>
          <AddBag people={people} />
        </div>
      )}
      {ideas && !typing.open && <div className="mb-6 flex">{ideas}</div>}
      {piles.map(({ key, label, items }) => (
        <section key={key} aria-label={label ?? undefined}>
          {label && <h3 className={styles.whose}>{label}</h3>}
          <ul className={styles.quilt}>
            {items.map((item) => (
              <li key={item.id}>
                <Loose
                  item={item}
                  isWorn={key === "worn"}
                  isLoose={loose.includes(item)}
                  mark={marks?.get(item.person_id ?? "")}
                  onEdit={() => onEdit(item.id)}
                  onTap={() => tap(() => tick(item.id, !item.packed))}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
      {children}

      {(typing.open || all.length > 0) && (
        <div className={styles.foot}>
          <PackShelf
            count={
              typing.open ? (
                <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
                  <TypeIn typing={typing} />
                  {typing.value.trim() ? <Finds typing={typing} /> : more}
                </div>
              ) : (
                <div className="flex items-center gap-3 lg:grid lg:gap-1">
                  <PackCount
                    {...progress(items)}
                    bagless={ready.length}
                    where={leg === "home" ? "to go home" : undefined}
                    className="min-w-0 flex-1"
                  />
                  <PackHome />
                </div>
              )
            }
          />
        </div>
      )}
    </div>
  );
}

/** The most room a thing has on the quilt. */
const LARGEST = { w: 84, h: 68 };

/** One thing on the quilt. It keeps its place when it is ticked. */
function Loose({
  item,
  isWorn,
  isLoose,
  mark,
  onTap,
  onEdit,
}: {
  item: PackingItem;
  /** On the way there someone has it on. */
  isWorn: boolean;
  /** Not so for one that went in a bag just now. */
  isLoose: boolean;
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
        type={LEFT}
        lift="hold"
        aria-pressed={item.packed}
        aria-label={[
          item.name,
          mark?.name,
          isWorn ? WORN : item.packed ? "packed" : "still to pack",
          isLoose && "no bag yet",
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
          {withAmount(item)}
        </span>
      </DragPiece>
    </HoldToEdit>
  );
}
