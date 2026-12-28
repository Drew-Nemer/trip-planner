"use client";

import { UserPlus } from "lucide-react";
import type { ReactNode } from "react";
import { openTripPeople } from "@/features/navigation/trip-settings";

/** A row that opens who is coming, wherever the trip shows it. */
export function OpenPeople({ children }: { children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={openTripPeople}
      className="flex min-h-16 w-full cursor-pointer items-center gap-3.5 px-4 py-3 transition-colors hover:bg-accent active:bg-accent"
    >
      <span className="icon-tile tint-emerald-600 grid size-10 shrink-0 place-items-center rounded-full">
        <UserPlus className="size-5" aria-hidden />
      </span>
      {children}
    </button>
  );
}
