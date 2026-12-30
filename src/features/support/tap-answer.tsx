"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { frost } from "@/components/kit/day";
import { lastSave } from "@/components/save-failed";
import { copyShown, wasSlow } from "@/features/offline/shown-copy";
import { cn } from "@/lib/utils";
import { followGoing } from "./going";
import { keptAs, savedAt, useSavedAt } from "./saved-copy";
import { begin, isOutline, isSaving, tellWorker } from "./underway";
import { useSaving } from "./use-saving";

/** A page that opens sooner than this needs no answer of its own. */
const AT_ONCE_MS = 150;
/** After this long the copy on this device opens instead. */
const COPY_MS = 2500;
/** The same where the page before was too slow as well. */
const COPY_AGAIN_MS = 1000;
/** After this long, say that the line is slow, where there is no copy. */
const SLOW_MS = 5000;
/** Where a tap leads, and the address it was made on. */
type Going = { to: string; from: string; replaces?: boolean };

/** How often it looks whether the page has taken its outline's place. */
const LOOK_MS = 250;

/**
 * Shows at once that a tap on a link was felt. The next page appears when the
 * server first answers, and until then the old one stands there unchanged,
 * which on a slow line looks as if the tap did nothing.
 *
 * It listens to every link in the household's pages, and to every page the
 * app opens by itself, so no screen has to think of it. The outline of a page is not the page: as long as that is all
 * there is, the wait goes on.
 *
 * On a weak signal nobody waits long: the saved copy opens by itself, and
 * then brings itself up to date. But never while something is being saved:
 * the copy is a page loaded in full, which would cut the save off.
 */
export function TapAnswer() {
  const address = `${usePathname()}?${useSearchParams()}`;
  const [going, setGoing] = useState<Going | null>(null);
  const [wait, setWait] = useState<"none" | "moving" | "copy" | "slow">("none");
  // The tap led somewhere: the page is here now, or its outline is.
  if (going && going.from !== address) setGoing(null);
  const isComing = useComing(address);
  const waiting = going !== null || isComing;
  const wanted = going?.to ?? address;
  const saving = useSaving();
  const saved = useSavedAt(waiting && wait === "slow" ? wanted : null);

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
      setGoing({ to: to.pathname + to.search, from: address });
    };
    document.addEventListener("click", tapped);
    return () => document.removeEventListener("click", tapped);
  }, [address]);

  useEffect(
    () =>
      followGoing((to, way) => {
        const next = to.pathname + to.search;
        if (next === location.pathname + location.search) setGoing(null);
        // Another way to look at this page is on screen already.
        else if (keptIn(to) !== keptIn(new URL(location.href))) {
          setGoing({ to: next, from: address, replaces: way === "replace" });
        }
      }),
    [address],
  );

  useEffect(() => {
    if (!waiting) return;
    const end = begin("taps");
    const moving = setTimeout(() => setWait("moving"), AT_ONCE_MS);
    const copy = setTimeout(
      () => setWait("copy"),
      wasSlow() ? COPY_AGAIN_MS : COPY_MS,
    );
    const slow = setTimeout(() => setWait("slow"), SLOW_MS);
    return () => {
      end();
      clearTimeout(moving);
      clearTimeout(copy);
      clearTimeout(slow);
      setWait("none");
    };
  }, [waiting]);

  useEffect(() => {
    // A copy that is only an outline would open itself for ever.
    if (wait !== "copy" || (!going && copyShown())) return;
    let current = true;
    savedAt(wanted, { exactly: true }).then((at) => {
      // Without what was just saved it would look as if that were lost.
      if (!current || isSaving()) return;
      if (at && at.getTime() > lastSave()) openCopy(going);
    });
    return () => {
      current = false;
    };
  }, [wait, going, wanted]);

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
          {saving ? "Slow line, still saving" : "Slow line"}
          {saved && !saving && (
            <button
              type="button"
              onClick={() => openCopy(going)}
              className="strip-add inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-[0.8125rem] px-4"
            >
              Show the saved copy
            </button>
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

/** Loads the page in full, because only then can the worker give its copy. */
function openCopy(going: Going | null) {
  tellWorker({ type: "slow" });
  // Already there: the address is right, but it shows an outline.
  if (!going) location.reload();
  else if (going.replaces) location.replace(going.to);
  else location.assign(going.to);
}

const keptIn = ({ pathname, searchParams }: URL) =>
  keptAs(pathname, searchParams);
