"use client";

import { Snowflake, X } from "lucide-react";
import { useEffect, useState } from "react";
import { frost } from "@/components/kit/day";
import { SheetPanel } from "@/components/sheet";
import { hasSeen, markSeen } from "@/features/guide/seen";
import type { Person } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { alreadyThoughtOf, COLD_LIST } from "../cold";
import { usePacking } from "../selection";
import { readyLists } from "../starters";
import { AddThings } from "./add-item";

/**
 * Offers the cold-weather list, with the reason. It only opens the list: what
 * goes on it stays her choice. Opened or turned down, it is not offered again
 * for this trip on this device.
 */
export function ColdOffer({
  reason,
  people,
  days,
}: {
  /** Such as "Snow on Sat, Jan 2, down to 12°". */
  reason: string;
  people: Person[];
  /** How long the trip is, for the amounts. */
  days: number;
}) {
  const { tripId, items } = usePacking();
  const id = `cold-${tripId}`;
  // Nothing until the device has said whether this was answered before.
  const [stands, setStands] = useState<"answered" | "offered" | "open">(
    "answered",
  );
  useEffect(() => {
    if (!hasSeen(id)) setStands("offered");
  }, [id]);

  if (stands === "answered") return null;
  if (stands === "open") {
    return (
      <SheetPanel title="For the cold" onClose={() => setStands("answered")}>
        <p className="-mt-3 mb-4 text-sm text-muted-foreground">
          {reason}. Weather by{" "}
          <a
            href="https://open-meteo.com/"
            target="_blank"
            rel="noreferrer"
            className="underline"
          >
            Open-Meteo
          </a>
          .
        </p>
        <AddThings people={people} days={days} opensOn={COLD_LIST} />
      </SheetPanel>
    );
  }
  const list = readyLists(days).kits.find((kit) => kit.key === COLD_LIST);
  if (!list || alreadyThoughtOf(list.offers, items)) return null;
  return (
    <aside
      aria-label="For the cold"
      className={cn(
        frost("open"),
        "mb-5 flex w-fit max-w-full animate-in items-center rounded-[22px] fade-in",
      )}
    >
      <button
        type="button"
        className="flex min-h-14 min-w-0 cursor-pointer items-center gap-3 py-2 pl-4 text-left"
        onClick={() => {
          markSeen(id);
          setStands("open");
        }}
      >
        <Snowflake className="size-5 shrink-0 text-brand" aria-hidden />
        <span className="min-w-0 leading-snug">
          <span className="block font-semibold">{reason}</span>
          <span className="block text-sm text-muted-foreground">
            See the cold-weather list
          </span>
        </span>
      </button>
      <button
        type="button"
        aria-label="No thanks, don’t offer this again"
        className="mx-1 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-foreground/5"
        onClick={() => {
          markSeen(id);
          setStands("answered");
        }}
      >
        <X className="size-4.5" aria-hidden />
      </button>
    </aside>
  );
}
