"use client";

import { lookWith, summaryOf } from "../croquis/details";
import { LookPicture } from "../croquis/piece-picture";
import { SLOTS, slotTyped } from "../garments";
import { typedPieces } from "../sets";
import { useRoom } from "./dressing";

/**
 * How what she types will be drawn, before it is added. A suit or a set shows
 * each of its pieces, because that is how it goes on and into the bag.
 */
export function TypedPieces({ typed }: { typed: string }) {
  const { slot, closet } = useRoom();
  const pieces = typedPieces(typed, closet).flatMap((name) => {
    const goes = slotTyped(name, slot);
    const look = lookWith(name, goes);
    return look ? [{ name, goes, look }] : [];
  });
  if (pieces.length === 0) return null;
  if (pieces.length === 1) {
    const [{ goes, look }] = pieces;
    return (
      <p className="mt-2 flex items-center gap-3 text-sm text-muted-foreground">
        <LookPicture look={look} size={64} />
        <span>
          {summaryOf(look)}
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
      {pieces.map(({ name, look }) => (
        <li
          key={name}
          className="grid w-1/3 max-w-28 content-start justify-items-center gap-1 px-1"
        >
          <LookPicture look={look} size={64} />
          <span className="text-center leading-tight">{name}</span>
        </li>
      ))}
    </ul>
  );
}
