"use client";

import { Lightbulb } from "lucide-react";
import { MENU_ROW } from "@/components/kit/menu-style";
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { useTray } from "./tray";

/** The line of the view menu that brings up the tray of ideas. */
export function IdeasLine() {
  const tray = useTray();
  if (!tray) return null;
  const { count, isOpen, toggle } = tray;
  return (
    <>
      <DropdownMenuSeparator />
      <DropdownMenuItem className={MENU_ROW} onSelect={toggle}>
        <span
          aria-hidden
          className="grid h-6 w-8 place-items-center text-muted-foreground"
        >
          <Lightbulb />
        </span>
        <span className="flex-1">{isOpen ? "Close ideas" : "Ideas"}</span>
        {count > 0 && (
          <span className="min-w-6 rounded-lg bg-foreground/8 px-1.5 text-center text-[0.8125rem] leading-6 font-bold tabular-nums">
            {count}
          </span>
        )}
      </DropdownMenuItem>
    </>
  );
}
