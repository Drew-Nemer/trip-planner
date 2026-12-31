"use client";

import { useRef } from "react";
import { sendOnce } from "@/components/send-once";
import type { Bag } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import {
  bringBag,
  deleteBag,
  leaveBagBehind,
  makeBag,
  putBagIn,
} from "../actions";
import {
  BAG_KINDS,
  type BagKind,
  type BagOnTrip,
  isOrganizer,
  newBag,
  ORGANIZERS,
  readKind,
  standing,
} from "../bags";
import { whatWasIn } from "../left-home";
import { usePacking } from "../selection";
import { BagPicture } from "./bag-picture";
import { shortName } from "./organizers";
import styles from "./room.module.css";

/** The heading over them. */
export const SORT_WITH = "A bag to sort with";

/** What fits the picture's place, whatever the shape of the bag. */
const SIZES: Partial<Record<BagKind, number>> = { pouch: 26, toiletry: 32 };

/** Six names in the width of a phone. */
const SHORT = {
  zip_bag: "Zip bag",
  cube: "Cube",
  pouch: "Pouch",
  shoe_bag: "Shoe bag",
  jewelry: "Jewelry",
  toiletry: "Toiletry",
} satisfies Record<(typeof ORGANIZERS)[number], string>;

const LONGEST_WAIT_MS = 20_000;

/**
 * Small bags to put in the open one, one of each kind: one that is saved
 * already before a new one. One tap puts it in, with one Undo.
 */
export function SortBags({
  bag,
  named = false,
  onDone,
}: {
  bag: BagOnTrip;
  /** With the whole names, where there is room. */
  named?: boolean;
  onDone?: () => void;
}) {
  const { spaceKey, tripId, bags, more, run: runs } = usePacking();
  const onItsWay = useRef<number | null>(null);
  /**
   * One at a time: a second tap while a bag is made would make another. It
   * counts from when it is sent, so a tap without a signal blocks nothing, and
   * a save that never answers does so for a moment only.
   */
  const run: typeof runs = (text, action, undo) => {
    if (Date.now() - (onItsWay.current ?? 0) < LONGEST_WAIT_MS) return;
    const send = () => {
      onItsWay.current = Date.now();
      return action().finally(() => {
        onItsWay.current = null;
      });
    };
    runs(text, send, undo);
  };
  const isTheirs = (one: Bag) =>
    !bag.person_id || !one.person_id || one.person_id === bag.person_id;
  const free = [...standing(bags), ...more].filter(
    (one) => isOrganizer(one) && isTheirs(one),
  );

  function putIn(kind: BagKind, own: Bag | undefined) {
    const where = `is in ${bag.name}`;
    if (!own) {
      let made = "";
      run(
        `${newBag(kind, [...bags, ...more]).name} ${where}`,
        async () => {
          const to = { inside: bag.id, owner: bag.person_id };
          ({ id: made } = await sendOnce(tripId, [{ kind, ...to }], ([as]) =>
            makeBag(spaceKey, tripId, kind, { ...to, as }),
          ));
        },
        () => deleteBag(spaceKey, made),
      );
    } else if (more.includes(own)) {
      run(
        `${own.name} ${where}`,
        () => {
          const held = whatWasIn(tripId, own.id);
          return bringBag(spaceKey, tripId, own.id, bag.id, held);
        },
        () => leaveBagBehind(spaceKey, tripId, own.id),
      );
    } else {
      run(
        `${own.name} ${where}`,
        () => putBagIn(spaceKey, tripId, [own.id], bag.id),
        () => putBagIn(spaceKey, tripId, [own.id], null),
      );
    }
    onDone?.();
  }

  return (
    <ul
      className={
        named
          ? "grid grid-cols-3 gap-2"
          : "flex justify-between *:min-w-0 *:flex-1"
      }
    >
      {ORGANIZERS.map((kind) => {
        const own = free.find((one) => readKind(one.kind) === kind);
        const { color } = own ?? newBag(kind, [...bags, ...more]);
        const name = own?.name ?? BAG_KINDS[kind].label;
        return (
          <li key={kind}>
            <button
              type="button"
              aria-label={`Put ${own ? name : `a new ${name.toLowerCase()}`} in ${bag.name}`}
              className={cn(
                "press grid w-full cursor-pointer justify-items-center rounded-xl hover:bg-foreground/5",
                named && "gap-1.5 py-3",
              )}
              // The field keeps the cursor, for the next thing to type.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => putIn(kind, own)}
            >
              <span
                className={cn("grid items-center", named ? "h-14" : "h-11")}
              >
                <BagPicture
                  bag={{ kind, color }}
                  height={(SIZES[kind] ?? 36) * (named ? 1.4 : 1)}
                  className={styles.sortPicture}
                />
              </span>
              <span
                className={cn(
                  "as-typed max-w-full truncate font-semibold",
                  named ? "text-sm" : "text-[11px] leading-4 tracking-tight",
                )}
              >
                {named ? name : own ? shortName(own.name) : SHORT[kind]}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
