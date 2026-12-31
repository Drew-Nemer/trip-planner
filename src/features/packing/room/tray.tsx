"use client";

import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { DropTarget, RollingNumber } from "@/components/kit/motion";
import { bagDrawing } from "@/features/pictures/bag-picture";
import type { PackingItem } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { type BagOnTrip, bagInWords, insideOf, withInside } from "../bags";
import { IN_BAG, LEFT, trayOf } from "../drop";
import { byWhatItIs, type Group, inGroups } from "../group";
import { HEADINGS, type HeadingKey } from "../headings";
import { usePacking } from "../selection";
import { placed } from "./bag-inside";
import { BagPicture } from "./bag-picture";
import { InTray } from "./loose";
import { shortName } from "./organizers";
import type { OwnerMark } from "./owners";
import { packedOf } from "./packed";
import { fan } from "./piles";
import styles from "./room.module.css";
import { artFor } from "./thing-art";
import { usePlaces } from "./use-places";
import { useTap } from "./use-tap";
import { useRoom } from "./view-state";

/** The place of a pile, in pixels. */
const CELL = { x: 0, y: 0, w: 68, h: 50 };

/**
 * What is in the bag that was tapped, above what is still left to pack: a pile
 * for each group, and the small bags in it. With one group picked it is each
 * thing of that group by its name, and a tap takes it out again.
 */
export function Tray({
  bag,
  items,
  group,
  me,
  marks,
  onShow,
  onEdit,
}: {
  bag: BagOnTrip;
  /** Everything that could be in it. */
  items: PackingItem[];
  /** The one group that is looked at. */
  group: HeadingKey | null;
  me: string | null;
  marks: ReadonlyMap<string, OwnerMark> | null;
  onShow: (key: HeadingKey) => void;
  onEdit: (id: string) => void;
}) {
  const { asItLay, bags, leg } = usePacking();
  const { go } = useRoom();
  const within = withInside(bags, bag.id);
  const isIn = ({ packed, bag_id }: PackingItem) =>
    packed && within.has(bag_id ?? "");
  const now = packedOf(items.filter(isIn), leg);
  // Where things lie waits until she stops tapping. The counts don't.
  const laid = items.map(asItLay).filter(isIn);
  // What was in it when it was tapped. Anything else lands in it.
  const [there] = useState(() => new Set(now.map(({ id }) => id)));
  const lands = (id: string) => !there.has(id);
  const title = `In ${bagInWords(bag)}`;

  return (
    <DropTarget id={trayOf(bag.id)} accepts={[LEFT]} takes="in">
      <section className={styles.tray} data-tray aria-label={title}>
        <div className="flex flex-wrap items-center justify-between">
          <h2>
            <button
              type="button"
              className={styles.trayName}
              aria-label={`${title}. Open it`}
              onClick={() => go({ bag: bag.id, tray: bag.id }, { push: true })}
            >
              {title}
              <ChevronRight className="size-4" strokeWidth={2.6} aria-hidden />
            </button>
          </h2>
          {group && ofGroup(laid, group).length > 0 && (
            <p className="px-3.5 pt-1.5 text-[0.9375rem] leading-5 text-muted-foreground">
              A tap takes it out.
            </p>
          )}
        </div>
        {group ? (
          <Things
            key={group}
            group={group}
            laid={ofGroup(laid, group)}
            now={ofGroup(now, group)}
            items={items}
            isIn={isIn}
            lands={lands}
            me={me}
            marks={marks}
            onEdit={onEdit}
          />
        ) : (
          <Piles
            bag={bag}
            laid={laid}
            now={now}
            lands={lands}
            onShow={onShow}
          />
        )}
      </section>
    </DropTarget>
  );
}

/** The ids of the things of one group, in the order they lie. */
const ofGroup = (items: PackingItem[], group: HeadingKey) =>
  (inGroups(items).find(({ key }) => key === group)?.items ?? [])
    .sort(byWhatItIs)
    .map(({ id }) => id);

/** The things of one group in the bag, each by its name. */
function Things({
  group,
  laid,
  now,
  items,
  isIn,
  lands,
  me,
  marks,
  onEdit,
}: {
  group: HeadingKey;
  laid: string[];
  now: string[];
  items: PackingItem[];
  isIn: (item: PackingItem) => boolean;
  lands: (id: string) => boolean;
  me: string | null;
  marks: ReadonlyMap<string, OwnerMark> | null;
  onEdit: (id: string) => void;
}) {
  const { tick } = usePacking();
  const tap = useTap();
  const things = usePlaces(laid, now).flatMap(
    (key) => items.find(({ id }) => id === key) ?? [],
  );
  return (
    <ul
      className={styles.inTray}
      data-of="things"
      data-swiped={things.length > 8 ? "" : undefined}
    >
      {things.map((item) => (
        <li key={item.id}>
          <InTray
            item={item}
            mark={marks?.get(item.person_id ?? "")}
            isMine={item.person_id === me}
            isIn={isIn(item)}
            lands={lands(item.id)}
            onEdit={() => onEdit(item.id)}
            onTap={() => tap(() => tick(item.id, !item.packed))}
          />
        </li>
      ))}
      {things.length === 0 && (
        <li className={styles.trayEmpty}>
          Nothing from {HEADINGS[group]} in it yet.
        </li>
      )}
    </ul>
  );
}

/** Everything in the bag, a pile for each group, and then the small bags. */
function Piles({
  bag,
  laid,
  now,
  lands,
  onShow,
}: {
  bag: BagOnTrip;
  laid: PackingItem[];
  now: PackingItem[];
  lands: (id: string) => boolean;
  onShow: (key: HeadingKey) => void;
}) {
  const { bags } = usePacking();
  const { go } = useRoom();
  // What is in a small bag is counted on that bag.
  const isLoose = ({ bag_id }: PackingItem) => bag_id === bag.id;
  const lay = inGroups(laid.filter(isLoose));
  const piles = inGroups(now.filter(isLoose));
  const keys = usePlaces(
    lay.map(({ key }) => key),
    piles.map(({ key }) => key),
    { arePiles: true },
  ) as HeadingKey[];
  const small = insideOf(bags, bag.id);
  const count = keys.length + small.length;
  const ofPile = (groups: Group[], pile: HeadingKey) =>
    groups.find(({ key }) => key === pile)?.items ?? [];
  return (
    <ul
      className={styles.inTray}
      data-of="piles"
      data-swiped={count > 4 ? "" : undefined}
    >
      {keys.map((key) => (
        <li key={key}>
          <TrayPile
            label={HEADINGS[key]}
            laid={ofPile(lay, key)}
            now={ofPile(piles, key)}
            lands={lands}
            onOpen={() => onShow(key)}
          />
        </li>
      ))}
      {small.map((one) => (
        <li key={one.id}>
          <DropTarget
            id={one.id}
            accepts={[LEFT, IN_BAG]}
            takes="in"
            className="rounded-xl"
          >
            <SmallBag
              bag={one}
              packed={now.filter(({ bag_id }) => bag_id === one.id).length}
              onOpen={() => go({ bag: one.id, tray: bag.id }, { push: true })}
            />
          </DropTarget>
        </li>
      ))}
      {count === 0 && <li className={styles.trayEmpty}>Nothing in it yet.</li>}
    </ul>
  );
}

const counted = (count: number) =>
  `${count} ${count === 1 ? "thing" : "things"}`;

/** The top things of a group, one looking out from behind the other. */
function TrayPile({
  label,
  laid,
  now,
  lands,
  onOpen,
}: {
  label: string;
  /** What was on it before this run of taps. */
  laid: PackingItem[];
  /** What is on it by now. */
  now: PackingItem[];
  lands: (id: string) => boolean;
  onOpen: () => void;
}) {
  const shown = now.length > 0 ? now : laid;
  const things = shown.map((item) => {
    const { w, h } = artFor(item);
    return { id: item.id, w, h };
  });
  return (
    <button
      type="button"
      className={cn(styles.trayPile, now.length === 0 && "opacity-40")}
      aria-label={`${label}, ${counted(now.length)} in it. Look through them`}
      onClick={onOpen}
    >
      <span className={styles.trayFan}>
        {fan(things, CELL, 1).map((spot) => {
          const item = shown.find(({ id }) => id === spot.id);
          return (
            item && (
              <span
                key={spot.id}
                className={cn(styles.fanned, lands(spot.id) && "animate-land")}
                style={placed(spot, spot)}
              >
                <span className={styles.drawn}>{artFor(item).picture}</span>
              </span>
            )
          );
        })}
      </span>
      {/* There is room for one word: "Documents", without the money. */}
      <TrayLabel name={label.split(" ")[0]} count={now.length} />
    </button>
  );
}

/** A small bag that lies in it. A tap opens that one. */
function SmallBag({
  bag,
  packed,
  onOpen,
}: {
  bag: BagOnTrip;
  packed: number;
  onOpen: () => void;
}) {
  // A long one is drawn smaller, or its end would stick out of its place.
  const height = Math.min(46, CELL.w / bagDrawing(bag).shape);
  return (
    <button
      type="button"
      className={styles.trayPile}
      aria-label={`${bag.name}, ${packed === 0 ? "nothing in it yet" : `${counted(packed)} in it`}. Open it`}
      onClick={onOpen}
    >
      <span className={styles.trayFan}>
        <BagPicture bag={bag} height={height} isEmpty={packed === 0} />
      </span>
      <TrayLabel name={shortName(bag.name)} count={packed} />
    </button>
  );
}

function TrayLabel({ name, count }: { name: string; count: number }) {
  return (
    <span className={styles.trayLabel} aria-hidden>
      <span className="as-typed truncate">{name}</span>{" "}
      <span className="text-muted-foreground">
        <RollingNumber value={count} />
      </span>
    </span>
  );
}
