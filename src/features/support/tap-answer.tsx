"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { frost } from "@/components/kit/day";
import { cn } from "@/lib/utils";
import { keptAs, savedHref, useSavedAt } from "./saved-copy";
import { begin, isOutline } from "./underway";

/** A page that opens sooner than this needs no answer of its own. */
const AT_ONCE_MS = 150;
/** After this long, say so and offer the copy on this device. */
const SLOW_MS = 5000;
/** How often it looks whether the page has taken its outline's place. */
const LOOK_MS = 250;

/**
 * Shows at once that a tap on a link was felt. The next page appears when the
 * server first answers, and until then the old one stands there unchanged,
 * which on a slow line looks as if the tap did nothing.
 *
 * It listens to every link in the household's pages, so no screen has to
 * think of it. The outline of a page is not the page: as long as that is all
 * there is, the wait goes on, and so does the offer of the saved copy.
 */
export function TapAnswer() {
  const pathname = usePathname();
  const search = useSearchParams();
  const address = `${pathname}?${search}`;
  const [going, setGoing] = useState<{ to: string; from: string } | null>(null);
  const [wait, setWait] = useState<"none" | "moving" | "slow">("none");
  // The tap led somewhere: the page is here now, or its outline is.
  if (going && going.from !== address) setGoing(null);
  const isComing = useComing(address);
  const waiting = going !== null || isComing;
  const to = going?.to ?? keptAs(pathname, search);
  const saved = useSavedAt(waiting && wait === "slow" ? to : null);

  useEffect(() => {
    const tapped = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey) return;
      if (event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement)) return;
      if (link.target && link.target !== "_self") return;
      if (link.hasAttribute("download")) return;
      const to = new URL(link.href);
      if (to.origin !== location.origin || to.pathname.endsWith(".ics")) return;
      if (to.pathname + to.search === location.pathname + location.search) {
        return;
      }
      setGoing({ to: keptAs(to.pathname, to.searchParams), from: address });
    };
    document.addEventListener("click", tapped);
    return () => document.removeEventListener("click", tapped);
  }, [address]);

  // Before the address changes, which sets the worker to saving that page too.
  const isGoing = going !== null;
  useEffect(() => {
    if (isGoing) tellWorker(true);
  }, [isGoing]);

  useEffect(() => {
    if (!waiting) return;
    const end = begin("taps");
    const moving = setTimeout(() => {
      setWait("moving");
      tellWorker(true);
    }, AT_ONCE_MS);
    const slow = setTimeout(() => setWait("slow"), SLOW_MS);
    return () => {
      end();
      tellWorker(false);
      clearTimeout(moving);
      clearTimeout(slow);
      setWait("none");
    };
  }, [waiting]);

  if (!waiting || wait === "none") return null;
  return (
    <>
      <div
        aria-hidden
        className="tap-answer fixed inset-x-0 top-[env(safe-area-inset-top)] z-50 h-[3px] overflow-hidden bg-white/60"
      />
      <output className="sr-only">Loading</output>
      {wait === "slow" && (
        <div
          className={cn(
            frost("words"),
            "fixed inset-x-2.5 bottom-[calc(var(--frame-bottom)+0.625rem)] z-50 mx-auto flex min-h-14 max-w-md items-center justify-between gap-3 rounded-[1.25rem] py-1.5 pr-2 pl-4 text-[15px] font-semibold",
          )}
        >
          Slow line
          {saved && (
            // A full load on purpose: only that asks for the saved copy.
            <a
              href={savedHref(to)}
              className="strip-add inline-flex min-h-11 shrink-0 items-center rounded-[0.8125rem] px-4"
            >
              Show the saved copy
            </a>
          )}
        </div>
      )}
    </>
  );
}

/** Whether the page at this address is still on its way, or only an outline. */
function useComing(address: string): boolean {
  const [there, setThere] = useState<string | null>(null);
  useEffect(() => {
    const look = () => {
      if (isOutline()) return;
      setThere(address);
      clearInterval(timer);
    };
    const timer = setInterval(look, LOOK_MS);
    look();
    return () => clearInterval(timer);
  }, [address]);
  return there !== address;
}

/** The worker saves the other pages meanwhile. Not on a line she waits for. */
function tellWorker(waiting: boolean) {
  navigator.serviceWorker?.controller?.postMessage({ type: "wait", waiting });
}
