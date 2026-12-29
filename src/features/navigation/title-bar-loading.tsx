"use client";

import { usePathname } from "next/navigation";
import { OutlineMark } from "@/features/support/underway";
import { TITLE_BAR } from "./title-bar-style";

const TITLES: Record<string, string> = {
  bookings: "Bookings",
  outfits: "Outfits",
  packing: "Packing",
  pets: "Pets",
  todos: "To-dos",
};

/** These have one view, so no button to change it. */
const ONE_VIEW = ["pets", "todos"];

/**
 * Holds the title strip's place while it loads, in the same shape, with the
 * page's name in it, so nothing moves when the page arrives. A wide screen
 * needs nothing here: its bar belongs to the frame and stays.
 */
export function TitleBarLoading() {
  const area = usePathname().split("/")[5] ?? "";
  // The views of the trip go by its name, which is not known yet.
  const title = TITLES[area];
  return (
    <header data-wide className={`${TITLE_BAR} md:hidden`}>
      <OutlineMark />
      <div className="min-w-0 flex-1">
        {title ? (
          <h1 className="font-display text-2xl leading-7 italic">{title}</h1>
        ) : (
          <span className="my-1 block h-5 w-40 animate-pulse rounded bg-line" />
        )}
        <span className="my-0.5 block h-3 w-24 animate-pulse rounded bg-line" />
      </div>
      {!ONE_VIEW.includes(area) && (
        <span className="h-10.5 w-18 animate-pulse rounded-[0.875rem] bg-line" />
      )}
      <span className="h-10.5 w-11 rounded-[0.875rem] bg-ink" />
    </header>
  );
}
