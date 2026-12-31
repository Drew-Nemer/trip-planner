"use client";

import { ChevronDown } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { closeOnBack } from "@/components/back-closes";
import { iconFor, SLOT_ICONS } from "@/components/icons";
import { frost, Letter, PieceTile } from "@/components/kit/day";
import { MENU_PANEL } from "@/components/kit/menu-style";
import { DropTarget } from "@/components/kit/motion";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { bagKind } from "@/features/packing/bags";
import { isToPack } from "@/features/packing/leg";
import { BagPicture } from "@/features/packing/room/bag-picture";
import { WORN } from "@/features/packing/wearing";
import type { Bag, PackingItem } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { CHOICE_LETTERS } from "../choices";
import { PiecePicture } from "../croquis/piece-picture";
import { slotFor } from "../garments";
import styles from "./bag.module.css";
import { BagInside } from "./bag-inside";
import { smallCase } from "./bag-pictures";
import { letteredChoice } from "./choice-names";
import { useRoom } from "./dressing";
import { SMALL } from "./dressing-rail";
import { MenuChoice } from "./menu-choice";
import { shortNames } from "./names";

/** Long enough to see the last piece land before the bag shuts. */
const LANDS = 620;

/**
 * The open bag in place of the closet's rail on a phone. A piece can be let
 * go anywhere on it.
 */
export function BagRail() {
  const { setBagOpen } = useRoom();
  // The phone's Back shuts the bag, and the look stays.
  useEffect(() => closeOnBack(() => setBagOpen(false)), [setBagOpen]);
  return (
    <DropTarget id="bag" takes="in" className="rounded-[22px]">
      <section
        aria-label="What is packed of this outfit"
        data-bag-open
        tabIndex={-1}
        className={`${frost("rail")} ${styles.rail}`}
        onKeyDown={(event) => event.key === "Escape" && setBagOpen(false)}
      >
        <BagPanel>
          <button
            type="button"
            className="press -mr-1 inline-flex h-11 shrink-0 cursor-pointer items-center px-1.5 text-sm font-bold"
            onClick={() => setBagOpen(false)}
          >
            Closet
          </button>
        </BagPanel>
      </section>
    </DropTarget>
  );
}

/**
 * One look and its bag from close by. What is missing stands beside the bag
 * with a red ring, and what is packed lies in it. A tap moves a piece from one
 * to the other.
 */
export function BagPanel({ children }: { children?: ReactNode }) {
  const room = useRoom();
  const { inLook, bag, pack } = room;
  /** Another of the trip's bags, for a piece that is in it or meant for it. */
  const otherBag = (piece: PackingItem) =>
    room.bags.find((each) => each.id === piece.bag_id && each.id !== bag?.id);
  const missing = inLook.filter(isToPack);
  const packed = inLook.filter((piece) => piece.packed);
  const inside = packed.filter((piece) => !otherBag(piece));
  const elsewhere = packed.filter(otherBag);
  // What was in there when it was opened is simply there. The rest lands.
  const [there] = useState(() => new Set(inside.map((piece) => piece.id)));
  const names = shortNames(inLook);

  const putIn = (ids: string[]) => {
    pack(ids, true);
    // That was the last of it: the bag shuts, and so does the lock.
    if (ids.length === missing.length) {
      setTimeout(() => room.setBagOpen(false), LANDS);
    }
  };

  const count = (
    <span
      className={styles.count}
      data-said={missing.length > 1 ? "" : undefined}
    >
      {packed.length + missing.length === 0
        ? WORN
        : missing.length === 0
          ? `All ${packed.length} in`
          : `${packed.length} of ${packed.length + missing.length} in`}
    </span>
  );

  return (
    <>
      <div className={styles.head}>
        <BagName />
        {children && count}
        <span className="flex-1" />
        {missing.length > 1 && (
          <button
            type="button"
            className={SMALL}
            onClick={() => putIn(missing.map((piece) => piece.id))}
          >
            Pack all {missing.length}
          </button>
        )}
        {children ?? count}
      </div>
      <div className={styles.body}>
        {missing.length + elsewhere.length > 0 && (
          <ul
            className={styles.beside}
            data-many={
              missing.length + elsewhere.length > 2
                ? missing.length + elsewhere.length
                : undefined
            }
            aria-label="Not in this bag"
          >
            {[...missing, ...elsewhere].map((piece) => {
              const slot = slotFor(piece);
              const Icon = iconFor(piece.name, SLOT_ICONS[slot]);
              const other = otherBag(piece);
              const choice = letteredChoice(room.looks, room.shown, piece.id);
              return (
                <li key={piece.id} className={styles.waiting}>
                  <button
                    type="button"
                    title={piece.name}
                    aria-label={[
                      `${piece.name}${choice ? `, choice ${CHOICE_LETTERS[choice - 1]}` : ""}`,
                      piece.packed
                        ? `packed in ${other?.name}. Take it out`
                        : `still to pack. Put it in${other ? ` ${other.name}` : ""}`,
                    ].join(", ")}
                    className="press cursor-pointer"
                    onClick={() =>
                      piece.packed ? pack([piece.id], false) : putIn([piece.id])
                    }
                  >
                    <span data-tile={piece.id} className="block">
                      <PieceTile
                        name=""
                        packed={piece.packed}
                        on="curtain"
                        className={styles.tile}
                      >
                        <PiecePicture
                          name={piece.name}
                          slot={slot}
                          changes={piece.look}
                          size={50}
                          fallback={<Icon className="size-7" />}
                        />
                      </PieceTile>
                    </span>
                    {choice && (
                      <span className={styles.letter}>
                        <Letter letter={CHOICE_LETTERS[choice - 1]} />
                      </span>
                    )}
                    {other && <InOther bag={other} />}
                    <span className={styles.name} aria-hidden>
                      {names.get(piece.id)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <div className={styles.tray} data-bag data-gives>
          {/* biome-ignore lint/performance/noImgElement: a drawing that ships with the app */}
          <img src={smallCase(bag?.color).tray.src} alt="" draggable={false} />
          <div className={styles.trayInside}>
            <BagInside pieces={inside} width={300} height={96}>
              {(piece, picture) => (
                <button
                  type="button"
                  title={piece.name}
                  data-piece={piece.id}
                  aria-label={`${piece.name}, packed. Take it out`}
                  className={cn(
                    "press size-full cursor-pointer",
                    !there.has(piece.id) && "animate-land",
                  )}
                  onClick={() => pack([piece.id], false)}
                >
                  {picture}
                </button>
              )}
            </BagInside>
          </div>
        </div>
      </div>
    </>
  );
}

/** The bag's name. With more bags on the trip it opens to choose another. */
function BagName() {
  const { bag, bags, changeBag } = useRoom();
  const name = bag?.name ?? "Suitcase";
  if (bags.length < 2) {
    return <span className={styles.bagName}>{name}</span>;
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${name}. Choose another bag`}
        className="-mx-1.5 -my-1 inline-flex h-10 min-w-0 cursor-pointer items-center gap-1 rounded-lg px-1.5 outline-offset-0"
      >
        <span className={styles.bagName}>{name}</span>
        <ChevronDown
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className={MENU_PANEL}>
        {bags.map((each) => (
          <MenuChoice
            key={each.id}
            icon={bagKind(each).icon}
            on={each.id === bag?.id}
            onSelect={() => changeBag(each)}
          >
            {each.name}
          </MenuChoice>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function InOther({ bag }: { bag: Bag }) {
  return <BagPicture bag={bag} height={26} className={styles.other} />;
}
