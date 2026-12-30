"use client";

import { objectNamed } from "@/features/packing/room/objects";
import { lookWith, summaryOf } from "../croquis/details";
import { PiecePicture } from "../croquis/piece-picture";
import { SLOTS, slotFor, slotTyped } from "../garments";
import { typedPieces } from "../sets";
import { useRoom } from "./dressing";

/**
 * How what she types will be drawn, before it is added. A suit or a set shows
 * each of its pieces, because that is how it goes on and into the bag.
 */
export function TypedPieces({ typed }: { typed: string }) {
  const { slot, closet, restyledBy } = useRoom();
  const asked = restyledBy(typed);
  if (asked) {
    const piece = "id" in asked && closet.find(({ id }) => id === asked.id);
    if (!piece) return null;
    return (
      <p className="mt-2 flex items-center gap-3 text-sm text-muted-foreground">
        <PiecePicture
          name={asked.name}
          slot={slotFor(piece)}
          changes={asked.look}
          size={64}
        />
        <span>
          {asked.name}
          <span className="block">Was {piece.name}</span>
        </span>
      </p>
    );
  }
  const pieces = typedPieces(typed, closet).flatMap((name) => {
    const goes = slotTyped(name, slot);
    const look = lookWith(name, goes);
    return look || objectNamed(name) ? [{ name, goes, look }] : [];
  });
  if (pieces.length === 0) return null;
  if (pieces.length === 1) {
    const [{ name, goes, look }] = pieces;
    return (
      <p className="mt-2 flex items-center gap-3 text-sm text-muted-foreground">
        <PiecePicture name={name} slot={goes} size={64} />
        <span>
          {look ? summaryOf(look) : name}
          <span className="block">Goes with {SLOTS[goes].toLowerCase()}</span>
        </span>
      </p>
    );
  }
  return (
    <ul
      aria-label="Goes on in pieces"
      className="mt-2 flex w-full flex-wrap justify-center gap-y-2 text-[13px] text-muted-foreground"
    >
      {pieces.map(({ name, goes }) => (
        <li
          key={name}
          className="grid w-1/3 max-w-28 content-start justify-items-center gap-1 px-1"
        >
          <PiecePicture name={name} slot={goes} size={64} />
          <span className="text-center leading-tight">{name}</span>
        </li>
      ))}
    </ul>
  );
}
