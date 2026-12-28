"use client";

import type { LucideIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { cn } from "@/lib/utils";

/**
 * Groups that fold under their headings: a bag and its pockets, "Packed
 * (22)", "Earlier today", the how-tos in Help. Any number can be open.
 *
 * A fold hides rows you can do without for now. It is not for the things a
 * screen exists to show, and a fold never sits inside another fold. To open
 * one row where it stands, use the motion kit's ExpandRow.
 */
export function FoldGroup({
  defaultOpen = [],
  className,
  children,
}: {
  /** The `value` of each fold that starts open. */
  defaultOpen?: string[];
  className?: string;
  children: ReactNode;
}) {
  return (
    <Accordion type="multiple" defaultValue={defaultOpen} className={className}>
      {children}
    </Accordion>
  );
}

/** One group: its heading is the handle, drawn like every group heading. */
export function Fold({
  value,
  icon: Icon,
  tint,
  label,
  count,
  children,
  className,
  ...props
}: {
  value: string;
  icon?: LucideIcon;
  /** A `tint-…` class for the icon. Without one it takes the area's color. */
  tint?: string;
  /** A short label of one to three words, shown in capitals. */
  label: string;
  /** What is inside, said briefly: "3 of 8", "22", "2 to go". */
  count?: ReactNode;
  children: ReactNode;
} & Omit<ComponentProps<typeof AccordionItem>, "value" | "children">) {
  return (
    <AccordionItem value={value} className={className} {...props}>
      <AccordionTrigger className="min-h-11 cursor-pointer items-center gap-2 rounded-lg py-2 hover:no-underline">
        <span className="flex min-w-0 flex-1 items-center gap-2">
          {Icon && (
            <Icon
              aria-hidden
              className={cn(
                "icon-ink size-4 shrink-0",
                tint ?? "[--tint:var(--area,var(--muted-foreground))]",
              )}
            />
          )}
          <span className="caps truncate">{label}</span>
        </span>
        {count !== undefined && (
          <span className="label-tiny shrink-0 text-muted-foreground">
            {count}
          </span>
        )}
      </AccordionTrigger>
      <AccordionContent className="pb-2">{children}</AccordionContent>
    </AccordionItem>
  );
}
