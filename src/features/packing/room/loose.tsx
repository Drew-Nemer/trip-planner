"use client";

import type { CSSProperties } from "react";
import { frost } from "@/components/kit/day";
import { DragPiece } from "@/components/kit/motion";
import type { PackingItem } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { IN_BAG, LEFT } from "../drop";
import { isDraft, withAmount } from "../typing";
import { WORN } from "../wearing";
import { HoldToEdit } from "./hold-to-edit";
import { OwnerLabel } from "./owner-label";
import type { OwnerMark } from "./owners";
import styles from "./room.module.css";
import { artFor } from "./thing-art";

/** The most room a thing has on the quilt. */
const LARGEST = { w: 70, h: 58 };

type Shown = {
  item: PackingItem;
  /** Whose it is, where the things of several people lie together. */
  mark?: OwnerMark;
  /** Theirs who uses this phone. The letter is only for the things of others. */
  isMine: boolean;
};

/** A thing with its name under it. A faded one is not there any more. */
function Face({
  item,
  mark,
  isMine,
  isFaded,
  isStruck = false,
}: Shown & { isFaded: boolean; isStruck?: boolean }) {
  const { picture, w, h } = artFor(item);
  const by = Math.min(1, LARGEST.w / w, LARGEST.h / h);
  const name = withAmount(item);
  return (
    <>
      <span
        className={styles.looseThing}
        style={{ "--w": w * by, "--h": h * by, "--turn": 0 } as CSSProperties}
      >
        <span className={cn(styles.drawn, isFaded && "[--seen:0.4]")}>
          {picture}
        </span>
        {!isMine && <OwnerLabel mark={mark} />}
      </span>
      <span
        className={cn(
          frost("words"),
          styles.looseName,
          isFaded && "text-muted-foreground",
          isStruck && "line-through",
        )}
        data-long={/\S{10}/.test(name) || undefined}
      >
        {name}
      </span>
    </>
  );
}

/** One thing on the quilt. It keeps its place when it is ticked. */
export function Loose({
  isWorn,
  hasBag,
  onTap,
  onEdit,
  ...shown
}: Shown & {
  /** On the way there someone has it on. */
  isWorn: boolean;
  /** It is meant for a bag already, and a tap packs it there. */
  hasBag: boolean;
  onTap: () => void;
  onEdit: () => void;
}) {
  const { item, mark } = shown;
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
        <Face {...shown} isFaded={item.packed} isStruck={item.packed} />
      </DragPiece>
    </HoldToEdit>
  );
}

/** One thing in the tray. It keeps its place, too, when it is taken out. */
export function InTray({
  isIn,
  lands,
  onTap,
  onEdit,
  ...shown
}: Shown & {
  isIn: boolean;
  /** It came in while the tray was open. */
  lands: boolean;
  onTap: () => void;
  onEdit: () => void;
}) {
  const { item, mark } = shown;
  return (
    <HoldToEdit
      onEdit={onEdit}
      className={cn(styles.loose, lands && "animate-land")}
    >
      <DragPiece
        id={item.id}
        type={IN_BAG}
        lift="hold"
        aria-label={[
          item.name,
          mark?.name,
          isIn ? "packed. Take it out" : "taken out. Put it back",
        ]
          .filter(Boolean)
          .join(", ")}
        onActivate={onTap}
      >
        <Face {...shown} isFaded={!isIn} />
      </DragPiece>
    </HoldToEdit>
  );
}
