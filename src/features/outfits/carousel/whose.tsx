"use client";

import { Check, ChevronDown } from "lucide-react";
import Link from "next/link";
import { MENU_PANEL, MENU_ROW } from "@/components/kit/menu-style";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Figure } from "@/features/spaces/avatar";
import { CroquisFigure } from "../croquis/croquis-figure";
import { EVERYONE } from "../wardrobe/hrefs";

export type Face = { id: string; name: string; figure: Figure };

export const FaceOf = ({ figure }: { figure: Figure }) => (
  <CroquisFigure
    looks={[]}
    label=""
    crop="face"
    className="stage size-8 rounded-[0.6875rem] ring-2 ring-white"
    {...figure}
  />
);

/** Whose looks these are, as faces, and the way to see another's or all. */
export function Whose({
  faces,
  shown,
  hrefFor,
}: {
  faces: Face[];
  /** A person's id, or `EVERYONE`. */
  shown: string;
  hrefFor: (who: string) => string;
}) {
  const all = shown === EVERYONE;
  const together = faces.length === 2 ? "Both" : "Everyone";
  const now = faces.filter(({ id }) => all || id === shown);
  const choices = [
    ...faces.map(({ id, name, figure }) => ({ id, name, figures: [figure] })),
    {
      id: EVERYONE,
      name: together,
      figures: faces.slice(0, 3).map(({ figure }) => figure),
    },
  ];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="strip-tool pr-1.5 pl-1"
        aria-label={`Whose outfits: ${all ? together : now[0]?.name}. Change it.`}
      >
        <span className="flex -space-x-2" aria-hidden>
          {now.slice(0, 3).map(({ id, figure }) => (
            <FaceOf key={id} figure={figure} />
          ))}
        </span>
        <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={10} className={MENU_PANEL}>
        {choices.map(({ id, name, figures }) => (
          <DropdownMenuItem key={id} className={MENU_ROW} asChild>
            <Link
              href={hrefFor(id)}
              replace
              scroll={false}
              aria-current={id === shown ? "true" : undefined}
            >
              <span className="flex w-14 -space-x-3.5" aria-hidden>
                {figures.map((figure, at) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: never reordered
                  <FaceOf key={at} figure={figure} />
                ))}
              </span>
              <span className="as-typed min-w-0 flex-1 truncate">{name}</span>
              {id === shown && <Check aria-hidden />}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
