"use client";

import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { PANEL_TITLE, SmallPanel } from "@/components/kit/small-panel";

export type PlacesRow = {
  id: string;
  picture: ReactNode;
  name: string;
  /** "Sat, Jun 12, 7:30 PM", and what is known of its place. */
  fact: string;
};

/** A short list of plans to pick from, over the map. */
export function PlacesPanel({
  label,
  title,
  fact,
  rows,
  isOpen,
  onPick,
  onClose,
}: {
  label: string;
  title: string;
  fact?: string;
  rows: PlacesRow[];
  isOpen: boolean;
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <SmallPanel
      label={label}
      title={<h2 className={PANEL_TITLE}>{title}</h2>}
      fact={
        fact && (
          <p className="text-sm text-balance text-muted-foreground">{fact}</p>
        )
      }
      isOpen={isOpen}
      onClose={onClose}
    >
      <ul className="mt-2 grid gap-0.5">
        {rows.map(({ id, picture, name, fact: known }) => (
          <li key={id}>
            <button
              type="button"
              aria-haspopup="dialog"
              className="press flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-2xl px-1.5 py-1.5 text-left hover:bg-foreground/5"
              onClick={() => onPick(id)}
            >
              <span className="grid size-11 shrink-0 place-items-center">
                {picture}
              </span>
              <span className="grid min-w-0 flex-1">
                <span className="as-typed truncate font-semibold">{name}</span>
                <span className="truncate text-sm text-muted-foreground">
                  {known}
                </span>
              </span>
              <ChevronRight
                className="size-5 shrink-0 text-muted-foreground"
                aria-hidden
              />
            </button>
          </li>
        ))}
      </ul>
    </SmallPanel>
  );
}
