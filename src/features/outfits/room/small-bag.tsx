"use client";

import { type CSSProperties, useRef, useState } from "react";
import { ToPack } from "@/components/kit/day";
import { DropTarget } from "@/components/kit/motion";
import {
  Popover,
  PopoverArrow,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { type BagKind, readKind } from "@/features/packing/bags";
import { isToPack } from "@/features/packing/leg";
import { standingHeight } from "@/features/packing/room/bag-picture";
import { BagPicture } from "@/features/pictures/bag-picture";
import { cn } from "@/lib/utils";
import styles from "./bag.module.css";
import { BagInside } from "./bag-inside";
import { BagPanel } from "./bag-panel";
import { smallCase } from "./bag-pictures";
import { useRoom } from "./dressing";

/** The kinds that lie open on the rug with clothes in them. */
const OPENS: BagKind[] = ["suitcase", "carry_on"];

/** How much room the opened bag needs beside the small one, in pixels. */
const PANEL = 386 + 24;

/**
 * The bag this look goes into, on the rug beside her. It is open while a
 * piece is missing and shuts on the last one; a backpack or a tote stands
 * there as it is drawn everywhere else. A piece can be dropped on it. A tap
 * opens it from close by: on a computer beside it, and on a phone where
 * the closet's rail is, which is `BagRail`.
 */
export function SmallBag({
  wide,
  className,
}: {
  /** Whether there is room to open it beside her. Null while unknown. */
  wide: boolean | null;
  className?: string;
}) {
  const { inLook, bag, bagOpen, setBagOpen, bags } = useRoom();
  const [side, setSide] = useState<"left" | "top">("left");
  const small = useRef<HTMLButtonElement>(null);
  if (inLook.length === 0 || (bagOpen && wide === false)) return null;
  const missing = inLook.filter(isToPack).length;
  const isWorn = inLook.some(({ wearing }) => wearing);
  const packed = inLook.filter(
    (piece) =>
      piece.packed &&
      (piece.bag_id === bag?.id ||
        !bags.some((each) => each.id === piece.bag_id)),
  );
  const name = bag?.name ?? "Suitcase";
  const picture = smallCase(bag?.color);
  const kind = readKind(bag?.kind ?? "suitcase");

  const open = (nowOpen: boolean) => {
    const left = small.current?.getBoundingClientRect().left ?? 0;
    // On a small screen there is only her on its other side.
    setSide(left > PANEL ? "left" : "top");
    setBagOpen(nowOpen);
  };

  return (
    <Popover open={bagOpen && wide === true} onOpenChange={open}>
      <DropTarget
        id="bag"
        takes="in"
        near={14}
        className={cn(styles.small, className)}
      >
        <PopoverTrigger
          ref={small}
          data-bag
          data-shut={missing === 0 ? "" : undefined}
          aria-label={
            missing === 0
              ? `${name}, ${isWorn ? "nothing of this outfit left to pack" : "this whole outfit is in"}. Open it`
              : `${name}, ${missing} of this outfit still to pack. Open it`
          }
          className={styles.case}
        >
          {OPENS.includes(kind) ? (
            <span className={styles.drawn} data-gives>
              {/* biome-ignore lint/performance/noImgElement: a drawing that ships with the app */}
              <img src={picture.open.src} alt="" draggable={false} />
              <span className={styles.smallInside}>
                <BagInside pieces={packed} width={250} height={120} />
              </span>
              {/* biome-ignore lint/performance/noImgElement: a drawing that ships with the app */}
              <img src={picture.shut.src} alt="" draggable={false} />
            </span>
          ) : (
            bag && (
              <span
                className={styles.standing}
                data-gives
                style={{ "--high": standingHeight(kind, 100) } as CSSProperties}
              >
                <BagPicture bag={bag} />
              </span>
            )
          )}
          {missing > 0 && <ToPack count={missing} />}
        </PopoverTrigger>
      </DropTarget>
      <PopoverContent
        side={side}
        align={side === "left" ? "end" : "start"}
        alignOffset={-18}
        sideOffset={6}
        collisionPadding={14}
        aria-label="What is packed of this outfit"
        className={styles.panel}
      >
        <BagPanel />
        <PopoverArrow width={22} height={11} className="fill-white" />
      </PopoverContent>
    </Popover>
  );
}
