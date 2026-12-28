"use client";

import type { LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/**
 * A button that is only an icon. It cannot be made without a name: the name
 * is what a screen reader says, and what a computer shows in a tooltip when
 * the pointer rests on it. A phone shows no tooltip, so use this on a phone
 * only where the icon is one people already know (close, more, filter, add).
 */
export function IconButton({
  icon: Icon,
  label,
  on = false,
  shortcut,
  className,
  ...props
}: {
  icon: LucideIcon;
  /** What the button does, in two or three words: "Filter", "More". */
  label: string;
  /** Something is set behind this tool, such as a filter that is on. */
  on?: boolean;
  /** The key that does the same thing on a computer, shown in the tooltip. */
  shortcut?: string;
} & Omit<ComponentProps<"button">, "children" | "aria-label">) {
  return (
    <TooltipProvider delayDuration={400}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={label}
            className={cn("tool press", on && "tool-on", className)}
            {...props}
          >
            <Icon className="size-5" aria-hidden />
          </button>
        </TooltipTrigger>
        <TooltipContent
          side="bottom"
          sideOffset={6}
          className="rounded-lg px-2.5 text-xs [@media(hover:none)]:hidden"
        >
          {label}
          {shortcut && (
            <kbd className="ml-2 rounded bg-background/20 px-1 font-sans text-[11px] font-semibold">
              {shortcut}
            </kbd>
          )}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
