"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { settleTaps } from "@/components/double-tap";
import { iconFor, SLOT_ICONS } from "@/components/icons";
import { toastUndo } from "@/components/kit/toast";
import { withTicks } from "@/features/offline/ticks";
import { useTicks } from "@/features/offline/use-ticks";
import { PiecePicture } from "@/features/outfits/croquis/piece-picture";
import type { BagOnTrip } from "@/features/packing/bags";
import { isToPack } from "@/features/packing/leg";
import { rowOf } from "./clothes-row";
import { leavePlan } from "./come-back";
import type { LookPiece } from "./types";

type TakeOut = (() => Promise<unknown>) | null;

const stateOf = (piece: LookPiece) =>
  piece.packed ? "packed" : piece.wearing ? "on them on the way" : "to pack";

/**
 * What is worn, as small pictures. A piece that is packed is simply there, and
 * so is one that is on them when they leave. One that is still to pack has a dashed edge, and shortly before leaving a red one that
 * says so. A tap packs it, in its bag if that is clear, and another tap takes
 * it out again. Each says which piece that was, for a tap meant for another.
 */
export function Clothes({
  pieces,
  bags,
  spaceKey,
  tripId,
  planId,
  isUrgent,
  look,
}: {
  pieces: LookPiece[];
  bags: BagOnTrip[];
  spaceKey: string;
  tripId: string;
  /** The plan it is worn for, which Back from the whole look opens again. */
  planId: string;
  /** They leave soon, so what is not packed is in red. */
  isUrgent: boolean;
  /** Where the whole look is, when it is more than fits here. */
  look: string;
}) {
  const { ticks, tick } = useTicks(spaceKey);
  /** What takes a thing out of the bag that a tap here put it in, by its id. */
  const putIn = useRef(new Map<string, Promise<TakeOut>>());
  const shown = withTicks(pieces, ticks, "out");
  // As it was when the plan was opened. Packing one must not move the next one
  // under the finger, where a second tap would pack that one too.
  const [opened] = useState(shown);
  if (shown.length === 0) return null;
  const row = rowOf(shown, opened);
  const more = shown.length - row.length;
  const pack = ({ id, packed, loose: item }: LookPiece) => {
    tick([id], !packed);
    const before = putIn.current.get(id);
    putIn.current.delete(id);
    if (packed) {
      void before?.then((takeOut) => takeOut?.());
    } else if (item) {
      putIn.current.set(
        id,
        import("@/features/packing/into-sure-bag").then(
          ({ intoSureBag }) => intoSureBag(spaceKey, tripId, { item, bags }),
          () => null,
        ),
      );
    }
  };
  const packAndSay = (piece: LookPiece) => {
    const { name, packed } = piece;
    pack(piece);
    // The second half of a double tap would take it straight out again.
    settleTaps();
    toastUndo({
      kind: packed ? "plan-unpacked" : "plan-packed",
      words: (count) =>
        `${packed ? "To pack again" : "Packed"}: ${count === 1 ? name : `${count} things`}`,
      undo: () => pack({ ...piece, packed: !packed }),
    });
  };
  const labelled = isUrgent && row.some(isToPack);
  return (
    <ul
      aria-label="What to wear"
      className={`mt-0.5 grid grid-cols-6 gap-[9px] ${labelled ? "mb-3" : ""}`}
    >
      {row.map((piece) => (
        <li key={piece.id} className="relative">
          <button
            type="button"
            aria-pressed={piece.packed}
            aria-label={`${piece.name}, ${stateOf(piece)}`}
            title={piece.name}
            className={`press grid h-14 w-full cursor-pointer place-items-center rounded-[15px] bg-white ${
              !isToPack(piece)
                ? "ring-1 ring-[#111114]/10"
                : isUrgent
                  ? "ring-[2.5px] ring-[#c22e18]"
                  : "border-[1.5px] border-dashed border-[#302c7c]/50"
            }`}
            onClick={() => packAndSay(piece)}
          >
            <Pictured piece={piece} />
          </button>
          {isUrgent && isToPack(piece) && (
            <span
              aria-hidden
              className="pointer-events-none absolute -bottom-[11px] left-1/2 h-5 -translate-x-1/2 rounded-[7px] bg-[#c22e18] px-[7px] text-[11.5px] leading-5 font-extrabold whitespace-nowrap text-white"
            >
              To pack
            </span>
          )}
        </li>
      ))}
      {more > 0 && (
        <li>
          {/* In place of the opened plan, so that Back lands on the page. */}
          <Link
            href={look}
            replace
            onNavigate={() => leavePlan(planId)}
            aria-label={`${more} more pieces`}
            className="press grid h-14 w-full place-items-center rounded-[15px] bg-[#302c7c]/8 text-[15px] font-extrabold text-[#302c7c]"
          >
            +{more}
          </Link>
        </li>
      )}
    </ul>
  );
}

/** As it is drawn while dressing and in the bag, or its kind's icon. */
function Pictured({ piece: { name, slot, look } }: { piece: LookPiece }) {
  const Icon = iconFor(name, SLOT_ICONS[slot]);
  return (
    <PiecePicture
      name={name}
      slot={slot}
      changes={look}
      size={42}
      fallback={<Icon className="size-7" strokeWidth={1.6} aria-hidden />}
    />
  );
}
