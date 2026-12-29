"use client";

import { Check, ChevronDown } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { AREA_ICONS } from "@/components/icons";
import { MENU_PANEL, MENU_ROW } from "@/components/kit/menu-style";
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
  href: string;
  /** The page is another one, so Back should return here. */
  push: boolean;
};

/** The small menu under the button that says how a page is looked at. */
export function ViewMenu({
  name,
  className,
  trigger,
  children,
}: {
  /** What the button is, read out. */
  name: string;
  /** The button's own classes. */
  className: string;
  trigger: ReactNode;
  /** `ViewLine`, `ViewKinds` and `ViewLayer`. */
  children: ReactNode;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={name} className={className}>
        {trigger}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={10}
        collisionPadding={10}
        className={`${MENU_PANEL} [&>[role=separator]:first-child]:hidden`}
      >
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** One line of the menu: a small picture, a word, and what it is set to. */
export function ViewLine({
  picture,
  label,
  isOn = false,
  end = isOn && <Check className="text-foreground" aria-hidden />,
  ...link
}: {
  picture: ReactNode;
  label: string;
  /** It is what shows now. */
  isOn?: boolean;
  /** At the end of the line, in place of the tick. */
  end?: ReactNode;
  href: string;
  replace?: boolean;
  scroll?: boolean;
  "aria-label"?: string;
}) {
  return (
    <DropdownMenuItem asChild className={MENU_ROW}>
      <Link {...link} aria-current={isOn ? "true" : undefined}>
        <span
          aria-hidden
          className="grid h-6 w-8 place-items-center text-muted-foreground"
        >
          {picture}
        </span>
        <span className={cn("flex-1", isOn && "font-semibold")}>{label}</span>
        {end}
      </Link>
    </DropdownMenuItem>
  );
}

/** A small drawing of a layout fills its place, where an icon keeps its size. */
const drawn = (picture: ReactNode) => (
  <span className="grid size-full [&>svg]:size-full!">{picture}</span>
);

/**
 * One button that shows the layout in use and opens a small picture of each.
 * It takes the room of one control however many views there are.
 */
export function ViewButton({
  current,
  choices,
  tour,
}: {
  current: string;
  choices: ViewChoice[];
  /** The name the guided tour points at this button by. */
  tour: string;
}) {
  const now = choices.find(({ value }) => value === current);
  return (
    <span className="inline-flex" data-tour={tour}>
      <ViewMenu
        name={`View: ${now?.label ?? "Usual"}. Change it.`}
        className="strip-tool"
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
        {choices.map(({ value, label, picture, href, push }) => (
          <ViewLine
            key={value}
            picture={drawn(picture)}
            label={label}
            isOn={value === current}
            href={href}
            replace={!push}
            scroll={false}
          />
        ))}
      </ViewMenu>
    </span>
  );
}

export type KindChoice = {
  value: string;
  label: string;
  icon?: ReactNode;
  href: string;
};

/** Narrows a view to one kind of thing, such as only the food. */
export function ViewKinds({
  current,
  choices,
}: {
  current: string;
  choices: KindChoice[];
}) {
  return (
    <>
      <DropdownMenuSeparator />
      {choices.map(({ value, label, icon, href }) => (
        <ViewLine
          key={value}
          picture={icon}
          label={label}
          isOn={value === current}
          href={href}
          replace
          scroll={false}
        />
      ))}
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
