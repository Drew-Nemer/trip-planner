"use client";

import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { frost, PackShelf } from "@/components/kit/day";
import { DragPiece, DropTarget, RollingNumber } from "@/components/kit/motion";
import type { PackingItem, Person } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { AddBag } from "../add-bag";
import { bagOwner, goesInBag, standing, withInside } from "../bags";
import { LEFT } from "../drop";
import {
  filterByWho,
  inNoBag,
  layOnBed,
  type Pile,
  progress,
  SEEN_AT_ONCE,
} from "../group";
import type { HeadingKey } from "../headings";
import { usePacking } from "../selection";
import { isDraft, withAmount } from "../typing";
import { WORN } from "../wearing";
import { nameKey } from "../words";
import { useAdding } from "./adding";
import { Forgot } from "./forgot";
import { GroupNames, toFirst } from "./group-names";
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
 * Every bag standing on the bed, and everything still to pack laid out on the
 * quilt in groups. A tap on a bag opens it. A tap on a thing ticks it, and
 * carrying it to a bag packs it there.
 */
export function AllBags({
  people,
  me,
  onEdit,
  empty,
  ideas,
  canAsk,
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
  /** There is still time to ask whether something was forgotten. */
  canAsk: boolean;
  /** What to add, under the line while nothing is typed. */
  more: ReactNode;
  children?: ReactNode;
}) {
  const {
    items: all,
    asItLay,
    coming,
    wearing,
    bags,
    leg,
    tick,
  } = usePacking();
  const { state, go } = useRoom();
  const typing = useAdding();
  const tap = useTap();
  const theirs = filterByWho(all, state.who);
  const items = theirs.filter(({ id }) => !wearing.has(id));
  const isLeft = (item: PackingItem) => !item.packed;
  const left = items.filter(isLeft);
  // What was added since comes first, clear of the panel it was typed in.
  const [known] = useState(() => new Set(all.map((item) => item.id)));
  // From "Forgot anything?". They join the others once she stops tapping, and
  // never bring back the headings, or the question itself would go.
  const [taken, setTaken] = useState<ReadonlySet<string>>(new Set());
  const isAmong = (names: ReadonlySet<string>, { id, name }: PackingItem) =>
    !known.has(id) && names.has(nameKey(name));
  const lying = items.filter(
    (item) => !asItLay(item).packed && !isAmong(coming, item),
  );
  const isFew =
    lying.filter((item) => !isAmong(taken, item)).length <= SEEN_AT_ONCE;
  // With nothing packed yet the list has only begun, and `ideas` stands there.
  const asks = canAsk && isFew && items.some((item) => asItLay(item).packed);
  // One group alone, until something is added that may belong to another.
  const [only, setOnly] = useState<{ key: HeadingKey; of: number } | null>(
    null,
  );
  const open = only && all.length <= only.of && !typing.open ? only.key : null;
  // One that was just ticked lies where it was a moment longer, so that the
  // next tap still finds the next thing. The counts don't wait for it.
  const { groups, piles } = layOnBed(lying, {
    all: all.filter((item) => !isAmong(coming, item)),
    me,
    isNew: (item) => !known.has(item.id),
    open,
    isFew,
  });
  const group = groups.find(({ key }) => key === open);
  // What was just typed in lies first, so the page goes on from there. The
  // names are back above it by then, and would lie over it.
  const start = useRef<HTMLSpanElement>(null);
  const seen = useRef(typing.added);
  useEffect(() => {
    if (typing.open || typing.added === seen.current) return;
    seen.current = typing.added;
    toFirst(start.current);
  }, [typing.open, typing.added]);
  // The line to type in finds things too, and takes the room.
  const hasNames = groups.length > 0 && !typing.open;
  // Ticked before anyone chose a bag for it, or on a trip without bags.
  const isReady = (item: PackingItem) =>
    item.packed && inNoBag([item], bags).length > 0;
  const ready = items.filter((item) => isReady(asItLay(item)));
  const on = theirs.filter(({ id }) => wearing.has(id));
  const shown: Pile[] = group
    ? [{ ...group, label: null }]
    : [
        ...piles,
        {
          key: "ready",
          label: bags.length > 0 ? "Packed, no bag yet" : "Packed",
          items: ready,
        },
        { key: "worn", label: WORN, items: on },
      ].filter(({ items }) => items.length > 0);
  // With only one person's things there is nothing to tell apart.
  const owners = new Set(theirs.map(({ person_id }) => person_id));
  const marks = owners.size > 1 ? ownerMarks(people) : null;

  return (
    <div
      className={styles.bed}
      // What it asks last can reach down to the foot, and a notice would come
      // up where the next one is tapped.
      data-foot={typing.open ? "typing" : asks ? "shelf" : "hem"}
    >
      <RoomPicture bags />
      {bags.length > 0 && (
        <div className={styles.bags}>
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
          <AddBag people={people} look="plus" />
        </div>
      )}

      {all.length === 0 && !typing.open ? (
        empty
      ) : (
        <>
          {hasNames && (
            <GroupNames
              start={start}
              groups={groups}
              shown={open}
              onShow={(key) => setOnly(key && { key, of: all.length })}
            />
          )}
          <div
            className={cn(
              "mb-2.5 flex min-h-9 flex-wrap items-center justify-between gap-x-3",
              hasNames ? "mt-1" : "mt-6",
            )}
          >
            <h2 className="min-w-0 font-display text-2xl leading-7">
              <WhatIsLeft
                left={(group ? group.items.filter(isLeft) : left).length}
                group={group?.label}
                bagless={bags.length > 0 ? items.filter(isReady).length : 0}
                isEmpty={items.length === 0}
                isHome={leg === "home"}
              />
            </h2>
            <PackHome />
            {bags.length === 0 && <AddBag people={people} />}
          </div>
        </>
      )}
      {ideas && !asks && !typing.open && (
        <div className="mb-6 flex">{ideas}</div>
      )}
      {shown.map(({ key, label, items }) => (
        <section key={key} aria-label={label ?? undefined}>
          {label && <h3 className={styles.kind}>{label}</h3>}
          <ul className={styles.quilt}>
            {items.map((item) => (
              <li key={item.id}>
                <Loose
                  item={item}
                  isWorn={key === "worn"}
                  hasBag={bags.some(({ id }) => id === item.bag_id)}
                  mark={marks?.get(item.person_id ?? "")}
                  isMine={item.person_id === me}
                  onEdit={() => onEdit(item.id)}
                  onTap={() => tap(() => tick(item.id, !item.packed))}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
      {children}
      {asks && !typing.open && (
        <Forgot
          people={people}
          me={me}
          onTake={(name) =>
            setTaken((before) => new Set(before).add(nameKey(name)))
          }
        />
      )}

      {typing.open ? (
        <div className={styles.foot}>
          <PackShelf
            count={
              <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
                <TypeIn typing={typing} />
                {typing.value.trim() ? <Finds typing={typing} /> : more}
              </div>
            }
          />
        </div>
      ) : (
        <div className={styles.hem} aria-hidden />
      )}
    </div>
  );
}

/** The one count on this page, in a few plain words. */
function WhatIsLeft({
  left,
  group,
  bagless,
  isEmpty,
  isHome,
}: {
  left: number;
  /** The one group it is about. */
  group?: string;
  /** Ticked and in no bag, so it never says all is packed. */
  bagless: number;
  /** Nothing is on the list. */
  isEmpty: boolean;
  isHome: boolean;
}) {
  if (isEmpty) return "Nothing to pack yet";
  if (left > 0) {
    return (
      <>
        <RollingNumber value={left} />
        {group ? ` left in ${group}` : " left to pack"}
        {isHome && " to go home"}
      </>
    );
  }
  if (group) return `${group}: all packed`;
  if (bagless > 0) return `${bagless} without a bag`;
  return isHome ? "All packed to go home" : "All packed";
}

/** The most room a thing has on the quilt. */
const LARGEST = { w: 70, h: 58 };

/** One thing on the quilt. It keeps its place when it is ticked. */
function Loose({
  item,
  isWorn,
  hasBag,
  mark,
  isMine,
  onTap,
  onEdit,
}: {
  item: PackingItem;
  /** On the way there someone has it on. */
  isWorn: boolean;
  /** It is meant for a bag already, and a tap packs it there. */
  hasBag: boolean;
  /** Whose it is, where the things of several people lie together. */
  mark?: OwnerMark;
  /** Theirs who uses this phone. The letter is only for the things of others. */
  isMine: boolean;
  onTap: () => void;
  onEdit: () => void;
}) {
  const { picture, w, h } = artFor(item);
  const by = Math.min(1, LARGEST.w / w, LARGEST.h / h);
  const name = withAmount(item);
  return (
    <HoldToEdit
      onEdit={onEdit}
      className={cn(styles.loose, isDraft(item.id) && "pointer-events-none")}
    >
      <DragPiece
        id={item.id}
        type={LEFT}
        lift="hold"
        aria-pressed={item.packed}
        aria-label={[
          item.name,
          mark?.name,
          isWorn ? WORN : item.packed ? "packed" : "still to pack",
          !isWorn && !hasBag && "no bag yet",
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
          {!isMine && <OwnerLabel mark={mark} />}
        </span>
        <span
          className={cn(
            frost("words"),
            styles.looseName,
            item.packed && "text-muted-foreground line-through",
          )}
          data-long={/\S{10}/.test(name) || undefined}
        >
          {name}
        </span>
      </DragPiece>
    </HoldToEdit>
  );
}
