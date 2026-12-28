"use client";

import { Check, Luggage, PackageOpen } from "lucide-react";
import type { ReactNode } from "react";
import { DropTarget, useDropTarget } from "@/components/kit/motion";
import type { Bag } from "@/lib/database.types";
import { BagIcon } from "./bag-sheet";
import { listTarget, OUT, PACKED, trayTarget } from "./drop";
import type { Placed } from "./selection";

/** One place in the tray. It swells a little under the thing in the hand. */
function Place({
  id,
  icon,
  label,
  note,
  typed = false,
}: {
  id: string;
  icon: ReactNode;
  label: string;
  note?: string;
  /** The label is a name someone typed. */
  typed?: boolean;
}) {
  const { ref, over } = useDropTarget(trayTarget(id));
  return (
    <li
      ref={ref}
      className={`flex min-h-20 w-20 flex-col items-center justify-center gap-0.5 rounded-2xl px-1.5 py-2 text-center motion-safe:transition-transform ${
        over
          ? "bg-foreground text-background motion-safe:scale-110"
          : "bg-secondary"
      }`}
    >
      {icon}
      <span
        className={`w-full truncate text-xs font-medium ${typed ? "as-typed" : ""}`}
      >
        {label}
      </span>
      {note && (
        <span
          className={`text-xs ${over ? "opacity-80" : "text-muted-foreground"}`}
        >
          {note}
        </span>
      )}
    </li>
  );
}

/**
 * The bags, lined up at the foot of the screen while something is being
 * carried, so any bag is in reach from anywhere in a long list. It keeps its
 * place while hidden, because a drop is measured from the moment of lifting.
 */
export function BagTray({ bags, items }: { bags: Bag[]; items: Placed[] }) {
  return (
    <ul
      aria-hidden
      className="glass-strong invisible absolute bottom-0 flex w-max max-w-[calc(100%-1.5rem)] flex-wrap justify-center gap-1.5 rounded-3xl p-2 opacity-0 shadow-lg transition-opacity group-data-carrying/tray:visible group-data-carrying/tray:opacity-100"
    >
      {bags.map((bag) => (
        <Place
          key={bag.id}
          id={bag.id}
          icon={<BagIcon bag={bag} className="size-7" />}
          label={bag.name}
          note={`${items.filter((item) => item.bag_id === bag.id && item.packed).length} in`}
          typed
        />
      ))}
      {bags.length === 0 && (
        <Place
          id={PACKED}
          icon={
            <span className="relative">
              <Luggage className="size-7" aria-hidden />
              <Check
                className="absolute -right-1.5 -bottom-0.5 size-4 rounded-full bg-brand p-0.5 text-brand-foreground"
                strokeWidth={4}
                aria-hidden
              />
            </span>
          }
          label="Packed"
        />
      )}
      <Place
        id={OUT}
        icon={<PackageOpen className="size-7" aria-hidden />}
        label="Take out"
      />
    </ul>
  );
}

/**
 * A bag's own section of the list, as a place to drop things from other
 * sections. What is already in it has nowhere to go here.
 */
export function BagSection({
  bagId,
  bags,
  children,
}: {
  /** Null for the things that are not in a bag. */
  bagId: string | null;
  bags: Bag[];
  children: ReactNode;
}) {
  const here = bagId ?? OUT;
  return (
    <DropTarget
      id={listTarget(here)}
      accepts={[OUT, ...bags.map((bag) => bag.id)].filter(
        (place) => place !== here,
      )}
      className="rounded-2xl"
    >
      {children}
    </DropTarget>
  );
}
