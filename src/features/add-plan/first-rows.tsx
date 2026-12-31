"use client";

import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { useKept } from "@/features/navigation/trip-place";
import { packingHref } from "@/features/navigation/trip-views";
import { stillToPack } from "@/features/offline/ticks";
import { useTicks } from "@/features/offline/use-ticks";
import type { Leg } from "@/features/packing/leg";
import { OBJECTS } from "@/features/pictures/set";

/** What there is to pack, for the way that is packed for now. */
export type ToPack = {
  things: Parameters<typeof stillToPack>[0];
  leg: Leg;
  /** The day they set off. After it nothing is left to do about it. */
  until: string;
};

/**
 * What else she may have come for, under the line: one plain row each, with
 * how much there is of it. A row with nothing in it isn't there.
 */
export function FirstRows({
  spaceKey,
  tripId,
  today,
  toPack,
  canChange,
  toSettle,
  onChange,
  onSettle,
}: {
  spaceKey: string;
  tripId: string;
  today: string;
  toPack: ToPack;
  canChange: boolean;
  /** How many things are still to settle. */
  toSettle: number;
  onChange: () => void;
  onSettle: () => void;
}) {
  const kept = useKept(tripId);
  const { ticks } = useTicks(spaceKey);
  const { things, leg, until } = toPack;
  // By the same rule as the number on "Packing" in the menu.
  const left = stillToPack(things, ticks, leg).length;
  const packs =
    today <= until && (left > 0 || (things.length === 0 && canChange));
  if (!packs && !canChange && toSettle === 0) return null;
  return (
    <ul className="-my-1 shrink-0">
      {packs && (
        <li>
          <Link href={packingHref(spaceKey, tripId, kept)} className={ROW}>
            <Inside
              picture={OBJECTS.suitcase}
              end={
                left > 0 && (
                  <span className="text-[0.9375rem] font-semibold text-muted-foreground tabular-nums">
                    {left} left
                  </span>
                )
              }
            >
              {left < things.length ? "Keep packing" : "Start packing"}
            </Inside>
          </Link>
        </li>
      )}
      {canChange && (
        <li>
          <button type="button" className={ROW} onClick={onChange}>
            <Inside picture={OBJECTS.wake}>Change a plan</Inside>
          </button>
        </li>
      )}
      {toSettle > 0 && (
        <li>
          <button type="button" className={ROW} onClick={onSettle}>
            <Inside
              picture={OBJECTS.outing}
              end={
                <span className="grid h-6 min-w-6 place-items-center rounded-full bg-[#c22e18] px-1.5 text-sm leading-none font-extrabold text-white tabular-nums">
                  {toSettle}
                </span>
              }
            >
              Settle what’s open
            </Inside>
          </button>
        </li>
      )}
    </ul>
  );
}

const ROW =
  "press flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl px-1.5 text-left text-[1.0625rem] font-bold hover:bg-accent";

function Inside({
  picture,
  end,
  children,
}: {
  picture: StaticImageData;
  end?: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <Image
        src={picture}
        alt=""
        unoptimized
        className="size-10 shrink-0 object-contain"
      />
      <span className="min-w-0 flex-1">{children}</span>
      {end}
    </>
  );
}
