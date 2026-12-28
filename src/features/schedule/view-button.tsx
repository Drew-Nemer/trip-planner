"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Sheet } from "@/components/sheet";

export type ViewChoice = {
  value: string;
  label: string;
  /** What the layout looks like, small enough to sit in the button too. */
  picture: ReactNode;
  href: string;
  /** The page is another one, so Back should return here. */
  push: boolean;
};

/**
 * One button that shows the layout in use and opens a picture of each. It
 * takes the room of one control however many views there are.
 */
export function ViewButton({
  current,
  choices,
  tour,
  children,
}: {
  current: string;
  choices: ViewChoice[];
  /** The name the guided tour points at this button by. */
  tour: string;
  /** What else changes the view, such as whether outfits are laid over it. */
  children?: ReactNode;
}) {
  const now = choices.find(({ value }) => value === current);

  return (
    <span className="inline-flex" data-tour={tour}>
      <Sheet
        title="View"
        triggerLabel={`View: ${now?.label ?? "Usual"}. Change it.`}
        triggerClassName="strip-tool"
        trigger={
          <>
            <span className="grid h-5.5 w-7 place-items-center [&>svg]:size-full">
              {now?.picture}
            </span>
            <span className="max-lg:hidden">{now?.label}</span>
            <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
          </>
        }
      >
        <ul className="grid grid-cols-3 gap-3">
          {choices.map(({ value, label, picture, href, push }) => (
            <li key={value}>
              <Link
                href={href}
                replace={!push}
                scroll={false}
                aria-current={value === current ? "true" : undefined}
                onClick={(event) =>
                  event.currentTarget.closest("dialog")?.close()
                }
                className="group block rounded-2xl text-center"
              >
                <span className="press grid h-24 place-items-center rounded-2xl border border-line bg-scene-ridge/60 text-muted-foreground transition-colors group-hover:border-foreground group-hover:text-foreground group-aria-[current]:border-primary group-aria-[current]:bg-primary group-aria-[current]:text-primary-foreground">
                  <span className="grid h-14 w-[4.75rem] place-items-center [&>svg]:size-full">
                    {picture}
                  </span>
                </span>
                <span className="mt-1.5 block text-sm font-semibold">
                  {label}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {children}
      </Sheet>
    </span>
  );
}

/**
 * Something laid over a view that can be taken away, such as the outfits on
 * the plan. It is a link like the views, so the choice is in the address,
 * and the panel stays open to show it change.
 */
export function ViewLayer({
  icon,
  label,
  on,
  href,
}: {
  icon: ReactNode;
  label: string;
  on: boolean;
  /** Where the other state lives. */
  href: string;
}) {
  return (
    <Link
      href={href}
      replace
      scroll={false}
      aria-label={`${label} ${on ? "are showing. Hide them." : "are hidden. Show them."}`}
      className="mt-5 flex min-h-12 items-center gap-3 border-t border-border pt-3 text-[15px] font-semibold [&_svg]:size-5"
    >
      <span className="text-muted-foreground">{icon}</span>
      <span className="flex-1">{label}</span>
      <span
        aria-hidden
        className={`flex h-7 w-12 items-center rounded-full p-0.5 transition-colors ${on ? "justify-end bg-primary" : "bg-foreground/20"}`}
      >
        <span className="size-6 rounded-full bg-white" />
      </span>
    </Link>
  );
}
