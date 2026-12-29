"use client";

import { ChevronDown, NotebookPen, UserRound } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Hanger } from "@/components/icons";
import { MENU_PANEL, MENU_ROW } from "@/components/kit/menu-style";
import { Sheet } from "@/components/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ABOUT_ID } from "./about-panel";
import { MenuChoice } from "./menu-choice";

const FIGURE_ID = "dress-figure";

const openAbout = () => document.getElementById(ABOUT_ID)?.click();

/** Lies over the look's name in the strip: a tap on it opens its panel. */
export function OpenAbout({ name }: { name: string }) {
  return (
    <button
      type="button"
      aria-label={`About ${name}`}
      className="size-full cursor-pointer rounded-xl hover:bg-foreground/5 active:bg-foreground/5"
      onClick={openAbout}
    />
  );
}

/**
 * The strip's View button while one look is open: back to all of them, and
 * what is not about clothes, the look's own details and how she is drawn.
 */
export function LookMenu({
  everyHref,
  views,
  others,
  about,
  person,
  children,
}: {
  /** Every look on its shelf. */
  everyHref: string;
  /** Other ways to look at them: lines for this menu. */
  views?: ReactNode;
  /** The other people's looks: lines after "One look". */
  others?: ReactNode;
  /** The panel with the look's name, plans and note. */
  about: ReactNode;
  /** Whose look it is; nobody's has no figure of its own to change. */
  person?: string;
  /** The panel that changes her figure. */
  children?: ReactNode;
}) {
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          className="strip-tool px-2.5"
          aria-label="View: one look"
        >
          <Hanger className="size-5" aria-hidden />
          <span className="max-lg:hidden">One look</span>
          <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={10} className={MENU_PANEL}>
          <DropdownMenuItem className={MENU_ROW} asChild>
            <Link href={everyHref}>Every day</Link>
          </DropdownMenuItem>
          {views}
          <MenuChoice on onSelect={() => {}}>
            One look
          </MenuChoice>
          {others}
          <DropdownMenuSeparator />
          <DropdownMenuItem className={MENU_ROW} onSelect={openAbout}>
            <NotebookPen aria-hidden /> Name, plans and notes
          </DropdownMenuItem>
          {person && (
            <DropdownMenuItem
              className={MENU_ROW}
              onSelect={() => document.getElementById(FIGURE_ID)?.click()}
            >
              <UserRound aria-hidden /> {person}’s figure
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {about}
      {person && (
        <Sheet
          title={`${person}’s figure`}
          trigger={null}
          triggerId={FIGURE_ID}
          triggerLabel={`${person}’s figure`}
          triggerClassName="hidden"
        >
          {children}
        </Sheet>
      )}
    </>
  );
}
