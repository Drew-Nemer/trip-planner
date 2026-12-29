"use client";

import { CircleAlert } from "lucide-react";
import { Toast } from "radix-ui";
import { useEffect, useReducer, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { currentToast, dismissToast, subscribeToasts } from "./toast-store";

export { dismissToast, toast } from "./toast-store";

/** An open panel mutes everything behind it, so its notices go inside it. */
const placeForNotices = () =>
  [...document.querySelectorAll("dialog[open]")].at(-1) ?? document.body;

/** Puts it above whatever is open, wherever it stands in the document. */
function raise(notice: HTMLElement | null) {
  if (!notice?.showPopover || notice.matches(":popover-open")) return;
  notice.showPopover();
}

/**
 * Draws the app's notices. Mounted once, near the root of the page. On a
 * phone a notice sits just above the floating bar, on a computer at the
 * bottom of the window, and a swipe down sends it away. A tray that opens at
 * the foot of a page sets `--tray` to its height, and notices stand above it.
 *
 * It is built on the Toast piece already inside the radix-ui package, so it
 * adds nothing to install. `toast()` takes the same arguments as Sonner's,
 * should the app ever move to it.
 */
export function Toaster({ className }: { className?: string }) {
  const item = useSyncExternalStore(subscribeToasts, currentToast, () => null);

  // A notice in a panel moves out when that panel closes, so Undo stays.
  const [, moveOut] = useReducer((times: number) => times + 1, 0);
  const isShowing = item !== null;
  useEffect(() => {
    if (!isShowing) return;
    document.addEventListener("close", moveOut, true);
    return () => document.removeEventListener("close", moveOut, true);
  }, [isShowing]);

  if (!item) return null;
  return (
    <Toast.Provider swipeDirection="down" label="Notice">
      <Toast.Root
        key={item.id}
        duration={item.duration}
        type={item.tone === "problem" ? "foreground" : "background"}
        onOpenChange={(open) => {
          if (!open) dismissToast(item.id);
        }}
        className="flex animate-in items-center gap-2.5 rounded-2xl bg-primary py-2 pr-2 pl-4 text-sm font-medium text-primary-foreground shadow-(--glass-shadow) duration-200 fade-in-0 slide-in-from-bottom-3 data-[swipe=cancel]:translate-y-0 data-[swipe=cancel]:transition-transform data-[swipe=move]:translate-y-(--radix-toast-swipe-move-y)"
      >
        {item.tone === "problem" && (
          <CircleAlert className="size-4 shrink-0" aria-hidden />
        )}
        <Toast.Title className="min-w-0 flex-1 py-1.5 pr-2">
          {item.text}
        </Toast.Title>
        {item.action && (
          <Toast.Action altText={item.action.label} asChild>
            <button
              type="button"
              className="press min-h-9 shrink-0 cursor-pointer rounded-full px-3 font-bold underline underline-offset-4 hover:bg-primary-foreground/15"
              onClick={() => void item.action?.onClick()}
            >
              {item.action.label}
            </button>
          </Toast.Action>
        )}
      </Toast.Root>
      {createPortal(
        <div
          ref={raise}
          popover="manual"
          className={cn(
            "fixed inset-x-4 top-auto bottom-[calc(var(--frame-bottom)+var(--tray,0rem)+0.75rem)] z-[60] m-0 mx-auto w-auto max-w-md overflow-visible border-0 bg-transparent p-0 md:bottom-[calc(var(--tray,0rem)+1.5rem)]",
            className,
          )}
        >
          <Toast.Viewport className="m-0 flex list-none flex-col p-0 outline-none" />
        </div>,
        placeForNotices(),
      )}
    </Toast.Provider>
  );
}
