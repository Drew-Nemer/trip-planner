"use client";

import { objectNamed } from "@/features/packing/room/objects";
import { lookWith, summaryOf } from "../croquis/details";
import { PiecePicture } from "../croquis/piece-picture";
import { SLOTS, slotFor, slotTyped } from "../garments";
import type { Said } from "../restyle-said";
import { typedPieces } from "../sets";
import { useRoom } from "./dressing";

/**
 * How what she types will be drawn, before it is added. A suit or a set shows
 * each of its pieces, because that is how it goes on and into the bag.
 */
export function TypedPieces({ typed }: { typed: string }) {
  const { slot, closet, restyledBy, listed } = useRoom();
  const asked = restyledBy(typed);
  if (asked) return "why" in asked ? null : <Changed {...asked} />;
  const pieces = typedPieces(typed, closet).flatMap((called) => {
    // One that is on the list already looks as it does there.
    const there = listed(called);
    const name = there?.name ?? called;
    const changes = there?.look;
    const goes = there ? slotFor(there) : slotTyped(name, slot);
    const look = lookWith(name, goes, changes);
    return look || objectNamed(name) ? [{ name, goes, look, changes }] : [];
  });
  if (pieces.length === 0) return null;
  if (pieces.length === 1) {
    const [{ name, goes, look, changes }] = pieces;
    return (
      <p className="mt-2 flex items-center gap-3 text-sm text-muted-foreground">
        <PiecePicture name={name} slot={goes} changes={changes} size={64} />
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
      {pieces.map(({ name, goes, changes }) => (
        <li
          key={name}
          className="grid w-1/3 max-w-28 content-start justify-items-center gap-1 px-1"
        >
          <PiecePicture name={name} slot={goes} changes={changes} size={64} />
          <span className="text-center leading-tight">{name}</span>
        </li>
      ))}
    </ul>
  );
}

/** What "make the jeans black" and "swap the boots" are going to do. */
function Changed({ restyled, off, on }: Exclude<Said, { why: string }>) {
  const { closet } = useRoom();
  const changes = [
    ...restyled.map((next) => ({ ...next, says: `Was ${next.was}` })),
    ...on.map((piece) => ({ ...piece, says: "Goes on" })),
    ...off.map((piece) => ({ ...piece, says: "Comes off, stays on the list" })),
  ].flatMap((next) => {
    const piece = closet.find(({ id }) => id === next.id);
    if (!piece) return [];
    const slot = slotFor(piece);
    // "My teddy" keeps her name for it in any color, so say the color.
    const look =
      "was" in next &&
      next.was === next.name &&
      lookWith(next.name, slot, next.look);
    return [{ ...next, slot, ...(look && { says: summaryOf(look) }) }];
  });
  return (
    <ul className="mt-2 grid gap-1 text-sm text-muted-foreground">
      {changes.map(({ id, name, look, slot, says }) => (
        <li key={id} className="flex items-center gap-3">
          <PiecePicture name={name} slot={slot} changes={look} size={64} />
          <span>
            {name}
            <span className="block">{says}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
