"use client";

import { Check, ChevronDown, UserRound } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { DressForm, Hanger } from "@/components/icons";
import { MENU_PANEL, MENU_ROW } from "@/components/kit/menu-style";
import { Sheet } from "@/components/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const FIGURE_ID = "dress-figure";

/** Beside the title: every look, and how she herself is drawn. */
export function RoomMenu({
  allHref,
  person,
  children,
}: {
  allHref: string;
  /** Whose look it is; nobody's has no figure of its own to change. */
  person?: string;
  /** The panel that changes her figure. */
  children?: ReactNode;
}) {
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          className="strip-tool"
          aria-label="View: Dressing room. Change it."
        >
          <Hanger className="size-5" aria-hidden />
          <span className="max-lg:hidden">Dressing room</span>
          <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={10} className={MENU_PANEL}>
          <DropdownMenuItem className={MENU_ROW}>
            <DressForm aria-hidden />
            <span className="flex-1">Dressing room</span>
            <Check aria-label="Showing now" />
          </DropdownMenuItem>
          <DropdownMenuItem asChild className={MENU_ROW}>
            <Link href={allHref}>
              <Hanger aria-hidden /> All looks
            </Link>
          </DropdownMenuItem>
          {person && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className={MENU_ROW}
                onSelect={() => document.getElementById(FIGURE_ID)?.click()}
              >
                <UserRound aria-hidden /> {person}’s figure
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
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
