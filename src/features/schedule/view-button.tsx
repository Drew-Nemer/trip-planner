"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { AREA_ICONS } from "@/components/icons";
import { MENU_ROW } from "@/components/kit/menu-style";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export type ViewChoice = {
  value: string;
  label: string;
  /** What the layout looks like, small enough to sit in the button too. */
  picture: ReactNode;
  /** A picture of the page itself, for the panel. Else it is `picture`. */
  page?: ReactNode;
  href: string;
  /** The page is another one, so Back should return here. */
  push: boolean;
  /** Told that it was picked, for a page that remembers it. */
  onPick?: () => void;
};

export type KindChoice = {
  value: string;
  label: string;
  icon?: ReactNode;
  /** How many there are, for a view that counts them. */
  count?: number;
  href: string;
};

/**
 * The one button that changes how a page is looked at, left of the plus on
 * every page that can be looked at in more than one way. It shows the view in
 * use and opens a picture of each. Pressing it, sliding to a picture and
 * letting go does it in one move.
 *
 * On a phone the strip of a trip's views has it in the middle, as the name of
 * the one you are in: see `middle` in `globals.css`.
 */
export function ViewButton({
  current,
  choices,
  only,
  dots,
  tour,
  children,
}: {
  /** Left out on a page that is none of them, which then only offers them. */
  current?: string;
  choices: ViewChoice[];
  /**
   * The one kind showing while the rest is left out. The button wears it, so
   * nobody thinks what is hidden has gone.
   */
  only?: Pick<KindChoice, "label" | "icon">;
  /** This view is one of so many that a swipe goes through, from 0. */
  dots?: { at: number; of: number };
  /** The name the guided tour points at this button by. */
  tour: string;
  /** What else can be changed: `ViewKinds`, `ViewLayer` and `ViewLine`. */
  children?: ReactNode;
}) {
  const now = choices.find(({ value }) => value === current);
  const { picture } = now ?? choices[0];
  return (
    <span className="inline-flex" data-tour={tour}>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={`View${now ? `: ${now.label}` : ""}${only ? `, only ${only.label}` : ""}. Change it.`}
          // The finger may go on to what opens, so the button lets go of it.
          onPointerDown={({ currentTarget, pointerId }) => {
            if (currentTarget.hasPointerCapture(pointerId)) {
              currentTarget.releasePointerCapture(pointerId);
            }
          }}
          className={cn(
            "strip-tool touch-none",
            only && "border-foreground ring-1 ring-foreground",
            "middle:h-11 middle:border-transparent middle:bg-transparent middle:px-2 middle:ring-0",
          )}
        >
          <span className="hidden flex-col items-center middle:flex">
            <span className="flex items-center gap-0.5 text-[17px] leading-7 font-bold">
              {only && (
                <span className="mr-0.5 text-brand [&>svg]:size-4.5">
                  {only.icon}
                </span>
              )}
              {now?.label ?? "View"}
              <ChevronDown
                className="size-3.5 text-muted-foreground"
                aria-hidden
              />
            </span>
            {dots && <Dots {...dots} />}
          </span>
          <span className="grid h-5.5 w-7 place-items-center middle:hidden [&>svg]:size-full">
            {only ? (
              <span className="[&>svg]:size-4.5">{only.icon}</span>
            ) : (
              picture
            )}
          </span>
          <span className="max-lg:hidden">
            {(only ?? now)?.label ?? "View"}
          </span>
          <ChevronDown
            className="size-4 text-muted-foreground middle:hidden"
            aria-hidden
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          sideOffset={13}
          collisionPadding={10}
          className="w-[min(23.125rem,calc(100vw-1.25rem))] rounded-[1.375rem] p-2"
        >
          <div className="grid auto-cols-fr grid-flow-col">
            {choices.map((choice) => (
              <ViewTile
                key={choice.value}
                {...choice}
                isOn={choice.value === current}
              />
            ))}
          </div>
          {children}
        </DropdownMenuContent>
      </DropdownMenu>
    </span>
  );
}

/** Says that there are more beside this one, a swipe away. */
function Dots({ at, of }: { at: number; of: number }) {
  return (
    <span
      aria-hidden
      // Not while the page has more days to slide to: a swipe does that then.
      className="flex h-3 items-start gap-1.5 [main:has([data-slides])_&]:invisible"
    >
      {Array.from({ length: of }, (_, index) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: they are their places
          key={index}
          className={cn(
            "size-1.5 rounded-full transition-colors duration-150",
            index === at ? "bg-brand" : "bg-foreground/25",
          )}
        />
      ))}
    </span>
  );
}

/** One view in the panel, as a small picture of itself. */
function ViewTile({
  label,
  picture,
  page = picture,
  isOn,
  href,
  push,
  onPick,
}: ViewChoice & { isOn: boolean }) {
  const inside = (
    <>
      <span
        aria-hidden
        className={cn(
          "grid aspect-4/3 w-full place-items-center overflow-hidden rounded-[0.9375rem] border bg-foreground/5 [&>img]:size-full [&>img]:object-cover [&>svg]:w-3/5",
          isOn
            ? "border-foreground ring-1 ring-foreground"
            : "border-foreground/15",
        )}
      >
        {page}
      </span>
      <span className={isOn ? "font-bold" : "font-medium"}>{label}</span>
    </>
  );
  const shared = {
    className:
      "press flex cursor-pointer flex-col items-center gap-1 rounded-[1.125rem] p-1.5 text-[15px] leading-5 sm:text-sm",
    "aria-current": isOn ? ("page" as const) : undefined,
  };
  // The one in use only closes the panel.
  return isOn ? (
    <DropdownMenuItem {...shared}>{inside}</DropdownMenuItem>
  ) : (
    <DropdownMenuItem asChild onSelect={onPick} {...shared}>
      <Link href={href} replace={!push} scroll={false}>
        {inside}
      </Link>
    </DropdownMenuItem>
  );
}

/** One line of the panel: a small picture, a word, and what it is set to. */
export function ViewLine({
  picture,
  label,
  end,
  ...link
}: {
  picture: ReactNode;
  label: string;
  /** At the end of the line. */
  end?: ReactNode;
  href: string;
  replace?: boolean;
  scroll?: boolean;
  "aria-label"?: string;
}) {
  return (
    <DropdownMenuItem asChild className={MENU_ROW}>
      <Link {...link}>
        <span
          aria-hidden
          className="grid h-6 w-8 place-items-center text-muted-foreground"
        >
          {picture}
        </span>
        <span className="flex-1">{label}</span>
        {end}
      </Link>
    </DropdownMenuItem>
  );
}

/** Narrows a view to one kind of thing, such as only the food: in one row. */
export function ViewKinds({
  current,
  choices,
}: {
  current: string;
  choices: KindChoice[];
}) {
  // "All" by itself is no choice, as on a trip with nothing booked.
  if (choices.length < 2) return null;
  return (
    <>
      <DropdownMenuSeparator />
      {/* As wide as the word, and the rest shared, so no two words touch. */}
      <div className="flex gap-0.5 max-[359px]:grid max-[359px]:grid-cols-3">
        {choices.map(({ value, label, icon, count, href }) => (
          <DropdownMenuItem
            key={value}
            asChild
            className="press flex min-h-14 min-w-11 flex-auto cursor-pointer flex-col items-center justify-end gap-1 rounded-[0.9375rem] px-0 py-2 text-center text-xs leading-4 font-semibold aria-[current]:bg-foreground aria-[current]:text-background aria-[current]:[&_.icon-ink]:text-current"
          >
            <Link
              href={href}
              replace
              scroll={false}
              aria-current={value === current ? "true" : undefined}
            >
              <span
                aria-hidden
                className={cn(
                  "grid flex-1 place-items-center",
                  // With a number to say, each is a picture of what it holds.
                  count === undefined
                    ? "[&>svg]:size-5"
                    : "w-full flex-none grid-rows-[2.75rem]",
                )}
              >
                {icon}
              </span>
              {label}
              {count !== undefined && (
                <span className="font-medium opacity-80">{count}</span>
              )}
            </Link>
          </DropdownMenuItem>
        ))}
      </div>
    </>
  );
}

/**
 * Something laid over a view that can be taken away, such as the outfits on
 * the plan. It is a link like the views, so the choice is in the address.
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
    <>
      <DropdownMenuSeparator />
      <ViewLine
        picture={icon}
        label={label}
        aria-label={`${label} ${on ? "are showing. Hide them." : "are hidden. Show them."}`}
        href={href}
        replace
        scroll={false}
        end={
          <span
            aria-hidden
            className={`flex h-6 w-10 items-center rounded-full p-0.5 ${on ? "justify-end bg-primary" : "bg-foreground/25"}`}
          >
            <span className="size-5 rounded-full bg-white" />
          </span>
        }
      />
    </>
  );
}

/** The outfits laid over the plans, in every look at the trip that has them. */
export function OutfitsLayer(layer: { on: boolean; href: string }) {
  const Hanger = AREA_ICONS.outfits;
  return <ViewLayer icon={<Hanger aria-hidden />} label="Outfits" {...layer} />;
}
