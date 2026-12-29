"use client";

import { CloudUpload, History, type LucideIcon, WifiOff } from "lucide-react";
import { useParams, usePathname, useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { waitingIn } from "@/features/offline/ticks";
import { useTicks } from "@/features/offline/use-ticks";
import {
  keptAs,
  SAVED_PARAM,
  savedTime,
  useSavedAt,
} from "@/features/support/saved-copy";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { checkConnection, useConnected } from "./connection";
import { frost } from "./kit/day";
import { SAVED } from "./save-failed";

/** Wait for a pause in typing before copying the open page again. */
const AFTER_A_SAVE_MS = 5000;
/** The other pages follow once the changes have stopped for a while. */
const AFTER_THE_LAST_SAVE_MS = 45_000;

const TRIP_PAGES = [
  routes.trip,
  routes.board,
  routes.schedule,
  routes.outfits,
  routes.packing,
  routes.todos,
];

/** `changed` says the copies of the other pages are out of date too. */
function keep(paths: string[], changed = false) {
  navigator.serviceWorker?.ready.then((worker) =>
    worker.active?.postMessage({ type: "keep", urls: paths, changed }),
  );
}

/**
 * Keeps a copy of the household's trips on this device so they open with no
 * signal. The copy is taken when a page opens and again shortly after each
 * change. A small note says when there is no signal, when ticks made here are
 * still to be sent, and when a saved copy was asked for. Otherwise it says
 * nothing.
 */
export function OfflineCopy() {
  const { spaceKey, tripId } = useParams<{
    spaceKey: string;
    tripId?: string;
  }>();
  const search = useSearchParams();
  const open = keptAs(usePathname(), search);
  const online = useConnected();
  const asked = search.has(SAVED_PARAM);
  const savedAt = useSavedAt(asked ? open : null);
  const toSend = waitingIn(useTicks(spaceKey).ticks).length;
  const late = useLasting(toSend > 0);

  useEffect(() => {
    navigator.serviceWorker?.register("/sw.js").catch(() => {});
    // This page may itself be the copy, shown because nothing answered. The
    // phone doesn't know that: it only knows it has joined a network.
    void checkConnection();
  }, []);

  useEffect(() => {
    if (!online || asked) return;
    // The open page first, then its trip, before any other trip. The worker
    // finds the rest by their links, but some of these are linked only from
    // panels that are still closed.
    const paths = [open, routes.space(spaceKey)];
    if (tripId) paths.push(...TRIP_PAGES.map((page) => page(spaceKey, tripId)));
    keep(paths);
    let soon: ReturnType<typeof setTimeout>;
    let later: ReturnType<typeof setTimeout> | undefined;
    const everything = () => {
      clearTimeout(later);
      later = undefined;
      keep(paths, true);
    };
    const changed = () => {
      clearTimeout(soon);
      clearTimeout(later);
      soon = setTimeout(() => keep(paths), AFTER_A_SAVE_MS);
      later = setTimeout(everything, AFTER_THE_LAST_SAVE_MS);
    };
    // Putting the phone away is often the last thing before losing signal.
    const leaving = () => {
      if (later && document.visibilityState === "hidden") everything();
    };
    window.addEventListener(SAVED, changed);
    document.addEventListener("visibilitychange", leaving);
    return () => {
      clearTimeout(soon);
      // Moving on before the wait is over must not leave old copies behind.
      if (later) everything();
      window.removeEventListener(SAVED, changed);
      document.removeEventListener("visibilitychange", leaving);
    };
  }, [online, asked, open, spaceKey, tripId]);

  if (!online) {
    return (
      <Note icon={WifiOff}>
        No signal
        <span className="font-medium">
          {toSend > 0
            ? `${ticksToSend(toSend)} later`
            : "Your trip is saved here"}
        </span>
      </Note>
    );
  }
  if (asked) {
    return (
      <Note icon={History}>
        Saved copy{savedAt && `, ${savedTime(savedAt)}`}
        {/* A full load on purpose: the copy must not be patched up. */}
        <a href={open} className="-my-2 py-2 underline underline-offset-4">
          Show the latest
        </a>
      </Note>
    );
  }
  if (late) return <Note icon={CloudUpload}>{ticksToSend(toSend)}</Note>;
  return null;
}

const ticksToSend = (count: number) =>
  `${count} ${count === 1 ? "tick" : "ticks"} to send`;

/** Longer than sending takes on an ordinary line, which needs no word. */
const LATE_MS = 5000;

/** Whether something has been true for a while. */
function useLasting(now: boolean): boolean {
  const [lasted, setLasted] = useState(false);
  if (lasted && !now) setLasted(false);
  useEffect(() => {
    if (!now) return;
    const timer = setTimeout(() => setLasted(true), LATE_MS);
    return () => clearTimeout(timer);
  }, [now]);
  return lasted && now;
}

/** One quiet line at the very top. The page moves down to make room for it. */
function Note({
  icon: Icon,
  children,
}: {
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <output
      data-offline
      className={cn(
        frost("words"),
        "fixed top-[calc(env(safe-area-inset-top)+0.3125rem)] left-1/2 z-40 flex h-7 max-w-[calc(100%-1.25rem)] -translate-x-1/2 items-center gap-2 overflow-hidden rounded-full px-3 text-[13px] font-semibold whitespace-nowrap",
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden />
      {children}
    </output>
  );
}
