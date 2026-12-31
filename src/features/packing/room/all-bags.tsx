"use client";

import {
  type ReactNode,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { closeOnBack } from "@/components/back-closes";
import { PackShelf } from "@/components/kit/day";
import { DropTarget, RollingNumber } from "@/components/kit/motion";
import type { PackingItem, Person } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { AddBag } from "../add-bag";
import { bagInWords, bagOwner, goesInBag, standing, withInside } from "../bags";
import { LEFT } from "../drop";
import {
  filterByWho,
  inGroups,
  inNoBag,
  layOnBed,
  type Pile,
  progress,
  SEEN_AT_ONCE,
} from "../group";
import type { HeadingKey } from "../headings";
import { usePacking } from "../selection";
import { WORN } from "../wearing";
import { nameKey } from "../words";
import { useAdding } from "./adding";
import { Forgot } from "./forgot";
import { GroupNames, NamesCover, toFirst } from "./group-names";
import { Loose } from "./loose";
import { ownerMarks } from "./owners";
import { PackHome } from "./pack-home";
import styles from "./room.module.css";
import { RoomPicture } from "./room-picture";
import { StandingBag } from "./standing-bag";
import { Tray } from "./tray";
import { Finds, TypeIn } from "./type-in";
import { useEscape } from "./use-escape";
import { useSaidBefore } from "./use-said-before";
import { useTap } from "./use-tap";
import { isAimed } from "./use-typing";
import { useRoom } from "./view-state";
import { isDone, placeIn } from "./where";

const NOWHERE: ReadonlySet<string> = new Set();

/**
 * Every bag standing on the bed, and everything still to pack laid out on the
 * quilt in groups. A tap on a thing ticks it, and carrying it to a bag packs
 * it there.
 *
 * A tap on a bag shows what is in it, in a tray above what is left. As long as
 * that is there a tap on a thing puts it in that bag. The same bag, tapped
 * again, closes it.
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
    changed,
    coming,
    wearing,
    bags,
    leg,
    tick,
    putIn,
  } = usePacking();
  const { state, go } = useRoom();
  const typing = useAdding();
  const tap = useTap();
  const theirs = filterByWho(all, state.who);
  const items = theirs.filter(({ id }) => !wearing.has(id));
  const left = items.filter(({ packed }) => !packed);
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
  const [isAsking, setAsking] = useState(false);
  const wasSaidBefore = useSaidBefore(isAsking);
  // The line to type in takes the room. What is typed goes in this bag.
  const tray = typing.open
    ? null
    : (standing(bags).find(({ id }) => id === state.tray) ?? null);
  const within = tray ? withInside(bags, tray.id) : NOWHERE;
  const lookInto = (bagId: string) => {
    changed();
    go({ tray: bagId === tray?.id ? null : bagId });
  };
  const close = () => go({ tray: null });
  const goesBack = useEffectEvent(close);
  const isLooking = tray !== null;
  useEffect(() => {
    if (isLooking) return closeOnBack(() => goesBack());
  }, [isLooking]);
  useEscape(tray && close);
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
    hasTray: tray !== null,
  });
  const group = groups.find(({ key }) => key === open);
  // Counted as it is, not as it lies: see `asItLay`.
  const leftIn = new Map(
    inGroups(left).map(({ key, items }) => [key, items.length]),
  );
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
  /** With a bag open, that is where a thing goes, whatever it was meant for. */
  const put = (item: PackingItem) => {
    const isIn = within.has(item.bag_id ?? "");
    if (!tray || isIn) return tick(item.id, !item.packed);
    const inside = bags.filter(({ id }) => within.has(id));
    putIn(item.id, placeIn(tray, inside)(item).id);
  };
  const shown: Pile[] = group
    ? [{ ...group, label: null }]
    : [
        ...piles,
        {
          key: "ready",
          label: bags.length > 0 ? "Packed, no bag yet" : "Packed",
          items: ready,
        },
        { key: "worn", label: WORN, items: tray ? [] : on },
      ].filter(({ items }) => items.length > 0);
  const show = (key: HeadingKey | null) => {
    changed();
    setOnly(key && { key, of: all.length });
  };
  // With only one person's things there is nothing to tell apart.
  const owners = new Set(theirs.map(({ person_id }) => person_id));
  const marks = owners.size > 1 ? ownerMarks(people) : null;

  return (
    <div
      className={styles.bed}
      // What it asks last can reach down to the foot, and a notice would come
      // up where the next one is tapped.
      data-foot={
        typing.open ? "typing" : isAsking && !wasSaidBefore ? "shelf" : "hem"
      }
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
                    look={
                      !tray ? "closed" : bag.id === tray.id ? "open" : "aside"
                    }
                    onClick={() => lookInto(bag.id)}
                  />
                </DropTarget>
              );
            })}
          </div>
          <AddBag people={people} look="plus" />
        </div>
      )}

      {hasNames && (
        <GroupNames
          start={start}
          groups={groups}
          leftIn={leftIn}
          shown={open}
          onShow={show}
        />
      )}
      <div className={styles.under}>
        {hasNames && <NamesCover />}
        {tray && (
          <Tray
            key={tray.id}
            bag={tray}
            items={items}
            group={group?.key ?? null}
            me={me}
            marks={marks}
            onShow={show}
            onEdit={onEdit}
          />
        )}
        {all.length === 0 && !typing.open ? (
          empty
        ) : (
          <div
            className={cn(
              "mb-2.5 flex min-h-9 flex-wrap items-center justify-between gap-x-3",
              tray ? "mt-4" : hasNames ? "mt-1" : "mt-6",
            )}
          >
            <h2 className="min-w-0 font-display text-2xl leading-7">
              <WhatIsLeft
                left={group ? (leftIn.get(group.key) ?? 0) : left.length}
                group={group?.label}
                bagless={bags.length > 0 ? items.filter(isReady).length : 0}
                isEmpty={items.length === 0}
                isHome={leg === "home"}
              />
            </h2>
            <PackHome />
            {bags.length === 0 && <AddBag people={people} />}
            {tray && shown.some(({ items }) => items.length > 0) && (
              <p className="w-full text-[0.9375rem] leading-5 text-muted-foreground">
                Tap a thing and it goes in {bagInWords(tray)}.
              </p>
            )}
          </div>
        )}
        {ideas && !asks && !typing.open && !tray && (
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
                    onTap={() => tap(() => put(item))}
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
            onShown={setAsking}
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
