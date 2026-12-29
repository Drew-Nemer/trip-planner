"use client";

import { CloudUpload, History, type LucideIcon, WifiOff } from "lucide-react";
import { useParams, usePathname, useSearchParams } from "next/navigation";
import {
  type ReactNode,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { endCopy, useCopyShown } from "@/features/offline/shown-copy";
import { waitingIn } from "@/features/offline/ticks";
import { useTicks } from "@/features/offline/use-ticks";
import {
  keptAs,
  SAVED_PARAM,
  savedTime,
  useSavedAt,
} from "@/features/support/saved-copy";
import { begin, tellWorker } from "@/features/support/underway";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { CAUGHT_UP } from "./auto-refresh";
import { checkConnection, useConnected, useOutdated } from "./connection";
import { frost } from "./kit/day";
import { lastSave, SAVED } from "./save-failed";

/** The page itself goes first, and its menu has to be complete. */
const AFTER_OPENING_MS = 1000;
/** Wait for a pause in typing before copying the open page again. */
const AFTER_A_SAVE_MS = 5000;
/** The other pages follow once the changes have stopped for a while. */
const AFTER_THE_LAST_SAVE_MS = 45_000;

const TRIP_PAGES = [
  routes.trip,
  routes.board,
  routes.map,
  routes.schedule,
  routes.outfits,
  routes.packing,
  routes.todos,
  routes.bookings,
  routes.leaving,
  routes.pets,
];

const still = () => () => {};

/**
 * Where the menu leads right now. It remembers which day and whose clothes
 * were looked at last, so the server doesn't know these addresses.
 */
const inTheMenu = () =>
  [...document.querySelectorAll<HTMLAnchorElement>('nav a[href^="/s/"]')].map(
    ({ href }) => {
      const { pathname, searchParams } = new URL(href);
      return keptAs(pathname, searchParams);
    },
  );

/**
 * Keeps a copy of the household's trips on this device so they open with no
 * signal, and at once where it is slow. The copies are brought up to date
 * when a page opens and shortly after each change. A small note says when
 * there is no signal, when ticks made here are still to be sent, and when a
 * copy is on screen. Otherwise it says nothing.
 */
export function OfflineCopy() {
  const { spaceKey, tripId } = useParams<{
    spaceKey: string;
    tripId?: string;
  }>();
  const search = useSearchParams();
  const open = keptAs(usePathname(), search);
  const online = useConnected();
  // The copy was drawn before anybody asked for it, so it starts without this.
  const isTakenOver = useSyncExternalStore(
    still,
    () => true,
    () => false,
  );
  const asked = isTakenOver && search.has(SAVED_PARAM);
  const savedAt = useSavedAt(asked ? open : null);
  const toSend = waitingIn(useTicks(spaceKey).ticks).length;
  const late = useLasting(toSend > 0, LATE_MS);
  const copy = useCopyShown();
  const isCopy = useLasting(copy !== null, COPY_SHOWN_MS);
  const lacksASave = copy !== null && copy.getTime() < lastSave();
  const outdated = useOutdated();

  useEffect(() => {
    navigator.serviceWorker?.register("/sw.js").catch(() => {});
    // This page may itself be the copy, shown because nothing answered. The
    // phone doesn't know that: it only knows it has joined a network.
    void checkConnection();
  }, []);

  // Another page takes the place of the copy, and that one is fresh.
  // biome-ignore lint/correctness/useExhaustiveDependencies: it ends with the page
  useEffect(() => endCopy, [open]);

  // On a copy the latest comes first. Nothing else gets in its way.
  const isLate = online && copy !== null;
  useEffect(() => (isLate ? begin("copies") : undefined), [isLate]);
  const mayKeep = online && !asked && !isLate;
  useEffect(() => {
    if (!mayKeep) return;
    // The open page first, then its trip, before any other trip. The worker
    // finds the rest by their links, but some of these are linked only from
    // panels that are still closed.
    const pages = tripId
      ? TRIP_PAGES.map((page) => page(spaceKey, tripId))
      : [];
    const keep = (only = false) =>
      navigator.serviceWorker?.ready.then(({ active }) =>
        tellWorker(
          { type: "keep", open, pages: [...pages, ...inTheMenu()], only },
          active,
        ),
      );
    let soon = setTimeout(keep, AFTER_OPENING_MS);
    let later: ReturnType<typeof setTimeout> | undefined;
    const everything = () => {
      clearTimeout(later);
      later = undefined;
      keep();
    };
    const changed = () => {
      clearTimeout(soon);
      clearTimeout(later);
      soon = setTimeout(() => keep(true), AFTER_A_SAVE_MS);
      later = setTimeout(everything, AFTER_THE_LAST_SAVE_MS);
    };
    // Putting the phone away is often the last thing before losing signal.
    const leaving = () => {
      if (later && document.visibilityState === "hidden") everything();
    };
    window.addEventListener(SAVED, changed);
    window.addEventListener(CAUGHT_UP, changed);
    document.addEventListener("visibilitychange", leaving);
    return () => {
      clearTimeout(soon);
      // Moving on before the wait is over must not leave old copies behind.
      if (later) everything();
      window.removeEventListener(SAVED, changed);
      window.removeEventListener(CAUGHT_UP, changed);
      document.removeEventListener("visibilitychange", leaving);
    };
  }, [mayKeep, open, spaceKey, tripId]);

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
  if (copy && (isCopy || lacksASave)) {
    return (
      <Note icon={History}>
        Saved copy, {savedTime(copy)}
        {!outdated && <span className="font-medium">Getting the latest</span>}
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
/** The same for bringing a copy up to date. */
const COPY_SHOWN_MS = 2000;

/** Whether something has been true for a while. */
function useLasting(now: boolean, ms: number): boolean {
  const [lasted, setLasted] = useState(false);
  if (lasted && !now) setLasted(false);
  useEffect(() => {
    if (!now) return;
    const timer = setTimeout(() => setLasted(true), ms);
    return () => clearTimeout(timer);
  }, [now, ms]);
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
