"use client";

import { NotebookPen, UserRound } from "lucide-react";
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

/** The panel's own row, for something that opens here instead of a page. */
const Line = ({
  picture,
  opens,
  children,
}: {
  picture: ReactNode;
  /** The id of the button that opens it. */
  opens: string;
  children: ReactNode;
}) => (
  <DropdownMenuItem
    className={MENU_ROW}
    onSelect={() => document.getElementById(opens)?.click()}
  >
    <span aria-hidden className="grid h-6 w-8 place-items-center">
      {picture}
    </span>
    {children}
  </DropdownMenuItem>
);

/**
 * The strip's View button while one look is open: the other ways to see them,
 * and what is not about clothes, the look's own details and how she is drawn.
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
        <DropdownMenuSeparator />
        {others}
        <Line opens={ABOUT_ID} picture={<NotebookPen />}>
          Name, plans and notes
        </Line>
        {person && (
          <Line opens={FIGURE_ID} picture={<UserRound />}>
            {person}’s figure
          </Line>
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
