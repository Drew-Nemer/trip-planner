"use client";

import { usePathname } from "next/navigation";
import { useSeenTrip } from "@/features/support/seen-trip";
import { OutlineMark } from "@/features/support/underway";
import { cn } from "@/lib/utils";
import {
  LONG_NAME,
  SHORT_NAME,
  TITLE_BAR,
  threeParts,
} from "./title-bar-style";
import { VIEWS } from "./trip-views";

const TITLES: Record<string, string> = {
  outfits: "Outfits",
  packing: "Packing",
  pets: "Pets",
  todos: "To-dos",
};

/** The pages that go by the trip's name, with the view in the middle. */
const IN_THE_MIDDLE: Record<string, string> = {
  board: VIEWS.path.label,
  schedule: VIEWS.calendar.label,
  map: VIEWS.map.label,
  bookings: VIEWS.bookings.label,
};

/** These have one view, so no button to change it. */
const ONE_VIEW = ["pets", "todos"];

/**
 * Holds the title strip's place while it loads, in the same shape, with the
 * page's name in it, so nothing moves when the page arrives. A wide screen
 * needs nothing here: its bar belongs to the frame and stays.
 */
export function TitleBarLoading() {
  const path = usePathname().split("/");
  const area = path[5] ?? "";
  const seen = useSeenTrip(path[4]);
  const view = IN_THE_MIDDLE[area];
  const title = view ? seen?.name : TITLES[area];
  return (
    <header
      data-wide
      className={cn(
        TITLE_BAR,
        "md:hidden",
        view && threeParts(title?.length ?? 0),
      )}
    >
      <OutlineMark />
      <div className="min-w-0 flex-1">
        {title ? (
          <h1
            className={cn(
              "as-typed truncate font-display text-2xl leading-7 italic",
              view && "max-[359px]:text-lg",
              title.length > (view ? SHORT_NAME : LONG_NAME) && "text-xl",
            )}
          >
            {title}
          </h1>
        ) : (
          <span className="my-1 block h-5 w-full max-w-40 animate-pulse rounded bg-line" />
        )}
        <span className="my-0.5 block h-3 w-full max-w-24 animate-pulse rounded bg-line" />
      </div>
      {view ? (
        <span className="h-11 min-w-14 px-1.5 text-center text-[17px] leading-6.5 font-bold">
          {view}
        </span>
      ) : (
        !ONE_VIEW.includes(area) && (
          <span className="h-10.5 w-18 animate-pulse rounded-[0.875rem] bg-line" />
        )
      )}
      <span className="h-10.5 w-11 justify-self-end rounded-[0.875rem] bg-primary worded:w-19" />
    </header>
  );
}
