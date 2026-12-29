"use client";

import type { ReactNode } from "react";
import type { OutfitFor } from "../actions";
import { useStartLook } from "../use-start-look";

/** One tap for a look whose place is known: the plus on a part of a day. */
export function StartLook({
  wornFor,
  wearer,
  label,
  className,
  children,
}: {
  wornFor: NonNullable<OutfitFor>;
  wearer: string | null;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const { pending, start } = useStartLook();
  return (
    <button
      type="button"
      aria-label={label}
      aria-busy={pending}
      className={className}
      onClick={() => start(wornFor, wearer)}
    >
      {children}
    </button>
  );
}
