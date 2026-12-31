"use client";

import { UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { MENU_ROW } from "@/components/kit/menu-style";
import { Sheet } from "@/components/sheet";
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { ViewButton, type ViewChoice } from "@/features/schedule/view-button";
import { ABOUT_ID } from "./about-panel";

const FIGURE_ID = "dress-figure";

/**
 * Lies over the look's name in the strip, on a phone over when it is worn as
 * well: a tap there opens the look's panel, with its plans. The trip's menu is
 * on the page of all outfits, as it is for one bag and all of them.
 */
export function OpenAbout({ name }: { name: string }) {
  return (
    <button
      type="button"
      aria-label={`About ${name}`}
      className="absolute inset-x-0 top-0 h-13.5 cursor-pointer rounded-xl hover:bg-foreground/5 active:bg-foreground/5 md:h-full"
      onClick={() => document.getElementById(ABOUT_ID)?.click()}
    />
  );
}

/**
 * The strip's View button while one look is open: the other ways to see them,
 * and how she is drawn. The look's own details open from its name.
 */
export function LookMenu({
  views,
  others,
  about,
  person,
  children,
}: {
  /** The ways to look at them, this one among them as "look". */
  views: ViewChoice[];
  /** The other people's looks: lines under the pictures. */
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
      <ViewButton tour="outfits-view" current="look" choices={views}>
        {(others || person) && <DropdownMenuSeparator />}
        {others}
        {person && (
          <DropdownMenuItem
            className={MENU_ROW}
            onSelect={() => document.getElementById(FIGURE_ID)?.click()}
          >
            <span aria-hidden className="grid h-6 w-8 place-items-center">
              <UserRound />
            </span>
            {person}’s figure
          </DropdownMenuItem>
        )}
      </ViewButton>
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
