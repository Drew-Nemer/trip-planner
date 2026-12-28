"use client";

import { X } from "lucide-react";
import type { ReactNode } from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/**
 * A task that takes the whole screen for a moment and gives it back: one
 * photo seen large, the map, dressing the figure on a phone. On a phone it
 * covers everything, on a computer it is a large window with the page dimmed
 * behind it. There is always a close button, and Escape or the phone's back
 * closes it too.
 *
 * Not for details of one thing (that is the sheet or the side panel, which
 * leave the list in view), and never one overlay on top of another.
 */
export function Overlay({
  title,
  description,
  hideTitle = false,
  trigger,
  open,
  onOpenChange,
  tools,
  children,
  className,
}: {
  /** Names the task. Always given, even when it is not shown. */
  title: string;
  /** One line under the title. */
  description?: string;
  /** For a photo, where a visible title would only repeat the picture. */
  hideTitle?: boolean;
  /** The thing that opens it. Leave out to open it with `open`. */
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Up to two tools for the top bar, beside Close. */
  tools?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent
        showCloseButton={false}
        className={cn(
          "inset-0 flex h-dvh max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 p-0 sm:inset-6 sm:h-auto sm:w-auto sm:max-w-none sm:rounded-3xl sm:border",
          className,
        )}
      >
        <header className="flex min-h-14 shrink-0 items-center gap-2 pt-[env(safe-area-inset-top)] pr-2 pl-5">
          <div className="min-w-0 flex-1">
            <DialogTitle
              className={cn(
                "truncate text-base leading-tight font-semibold",
                hideTitle && "sr-only",
              )}
            >
              {title}
            </DialogTitle>
            {description ? (
              <DialogDescription className="truncate text-[13px]">
                {description}
              </DialogDescription>
            ) : (
              <DialogDescription className="sr-only">{title}</DialogDescription>
            )}
          </div>
          {tools}
          <DialogClose aria-label="Close" className="tool press">
            <X className="size-5" aria-hidden />
          </DialogClose>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
          {children}
        </div>
      </DialogContent>
    </Dialog>
  );
}
