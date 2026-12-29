"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { frost } from "@/components/kit/day";
import { cn } from "@/lib/utils";
import { keptAs, savedHref, useSavedAt } from "./saved-copy";
import { begin } from "./underway";

/** A page that opens sooner than this needs no answer of its own. */
const AT_ONCE_MS = 150;
/** After this long, say so and offer the copy on this device. */
const SLOW_MS = 5000;

/**
 * Shows at once that a tap on a link was felt. The next page appears when the
 * server first answers, and until then the old one stands there unchanged,
 * which on a slow line looks as if the tap did nothing.
 *
 * It listens to every link in the household's pages, so no screen has to
 * think of it.
 */
export function TapAnswer() {
  const address = `${usePathname()}?${useSearchParams()}`;
  const [going, setGoing] = useState<{ to: string; from: string } | null>(null);
  const [wait, setWait] = useState<"none" | "moving" | "slow">("none");
  // The new page is here, whichever it turned out to be.
  if (going && going.from !== address) setGoing(null);
  const waiting = going !== null;
  const saved = useSavedAt(waiting && wait === "slow" ? going.to : null);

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
      setWait("none");
      setGoing({ to: keptAs(to.pathname, to.searchParams), from: address });
    };
    document.addEventListener("click", tapped);
    return () => document.removeEventListener("click", tapped);
  }, [address]);

  useEffect(() => {
    if (!waiting) return;
    const end = begin("taps");
    const moving = setTimeout(() => setWait("moving"), AT_ONCE_MS);
    const slow = setTimeout(() => setWait("slow"), SLOW_MS);
    return () => {
      end();
      clearTimeout(moving);
      clearTimeout(slow);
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
              href={savedHref(going.to)}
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
