"use client";

import { Ellipsis, NotebookPen, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { MENU_PANEL, MENU_ROW } from "@/components/kit/menu-style";
import { Sheet } from "@/components/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const FIGURE_ID = "dress-figure";
const ABOUT_ID = "about-look";

/** What is not about clothes: the look's own details, and how she is drawn. */
export function LookMenu({
  about,
  person,
  children,
}: {
  /** The panel with the look's name, plans and notes. */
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
          className="strip-tool px-3"
          aria-label="More about this look"
        >
          <Ellipsis className="size-5" aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={10} className={MENU_PANEL}>
          <DropdownMenuItem
            className={MENU_ROW}
            onSelect={() => document.getElementById(ABOUT_ID)?.click()}
          >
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
      <Sheet
        title="About this look"
        trigger={null}
        triggerId={ABOUT_ID}
        triggerLabel="Name, plans and notes"
        triggerClassName="hidden"
      >
        {about}
      </Sheet>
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
