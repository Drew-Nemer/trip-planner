"use client";

import { usePathname } from "next/navigation";
import { TITLE_BAR } from "./title-bar-style";

const TITLES: Record<string, string> = {
  outfits: "Outfits",
  packing: "Packing",
  pets: "Pets",
  schedule: "Plan",
  todos: "To-dos",
};

/**
 * Holds the title strip's place, with the page's name in it, while it loads.
 * A wide screen needs nothing here: its bar belongs to the frame and stays.
 */
export function TitleBarLoading() {
  const area = usePathname().split("/")[5] ?? "";
  const title = area === "overview" ? null : (TITLES[area] ?? "Plan");
  return (
    <header data-wide className={`${TITLE_BAR} md:hidden`}>
      {title ? (
        <h1 className="font-display text-2xl leading-7">{title}</h1>
      ) : (
        <span className="h-5 w-40 animate-pulse rounded bg-line" />
      )}
    </header>
  );
}
