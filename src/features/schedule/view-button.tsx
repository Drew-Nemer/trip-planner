"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { AREA_ICONS } from "@/components/icons";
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
  only,
  tour,
  children,
}: {
  current: string;
  choices: ViewChoice[];
  /**
   * The one kind of thing showing while the rest is left out. The button
   * wears it, so nobody thinks what is hidden has gone.
   */
  only?: { icon: ReactNode; label: string };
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
        triggerLabel={
          only
            ? `View: ${now?.label ?? "Usual"}, only ${only.label}. Change it.`
            : `View: ${now?.label ?? "Usual"}. Change it.`
        }
        triggerClassName={`strip-tool ${only ? "border-foreground! ring-1 ring-foreground" : ""}`}
        trigger={
          only ? (
            <>
              <span className="grid place-items-center [&>svg]:size-4.5">
                {only.icon}
              </span>
              {only.label}
              <ChevronDown className="size-4" aria-hidden />
            </>
          ) : (
            <>
              <span className="grid h-5.5 w-7 place-items-center [&>svg]:size-full">
                {now?.picture}
              </span>
              <span className="max-lg:hidden">{now?.label}</span>
              <ChevronDown
                className="size-4 text-muted-foreground"
                aria-hidden
              />
            </>
          )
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

export type KindChoice = {
  value: string;
  label: string;
  icon?: ReactNode;
  /** How many there are, for a view that counts them. */
  count?: number;
  href: string;
};

/**
 * Narrows a view to one kind of thing, such as only the food. Picking one
 * closes the panel, since the page behind it is what was asked for.
 */
export function ViewKinds({
  current,
  choices,
}: {
  current: string;
  choices: KindChoice[];
}) {
  // With a number to say, each is a picture of what it holds, in one row.
  if (choices.some(({ count }) => count !== undefined)) {
    return (
      <nav aria-label="Show" className="mt-4 border-t border-border pt-3">
        <ul className="grid auto-cols-fr grid-flow-col gap-0.5 max-[359px]:grid-flow-row max-[359px]:grid-cols-3">
          {choices.map(({ value, label, icon, count, href }) => (
            <li key={value}>
              <Link
                href={href}
                replace
                scroll={false}
                aria-current={value === current ? "true" : undefined}
                onClick={(event) =>
                  event.currentTarget.closest("dialog")?.close()
                }
                className="press flex h-full flex-col items-center rounded-[15px] pt-2 pb-2 text-center text-[12.5px] leading-4 font-bold hover:bg-accent aria-[current]:bg-foreground aria-[current]:text-background sm:text-sm"
              >
                <span className="mb-1 grid size-11 place-items-center">
                  {icon}
                </span>
                {label}
                <span className="font-medium opacity-80">{count}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    );
  }
  return (
    <nav aria-label="Show" className="mt-5 border-t border-border pt-4">
      <p aria-hidden className="mb-2.5 text-[15px] font-semibold">
        Show
      </p>
      <ul className="grid grid-cols-3 gap-2 max-[359px]:grid-cols-2 [&_svg]:shrink-0">
        {choices.map(({ value, label, icon, href }) => (
          <li key={value}>
            <Link
              href={href}
              replace
              scroll={false}
              aria-current={value === current ? "true" : undefined}
              onClick={(event) =>
                event.currentTarget.closest("dialog")?.close()
              }
              className={`chip press min-h-11 w-full justify-center px-2 ${value === current ? "chip-on" : ""}`}
            >
              {icon}
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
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

/** The outfits laid over the plans, in every look at the trip that has them. */
export function OutfitsLayer(layer: { on: boolean; href: string }) {
  const Hanger = AREA_ICONS.outfits;
  return <ViewLayer icon={<Hanger aria-hidden />} label="Outfits" {...layer} />;
}
