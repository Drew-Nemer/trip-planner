"use client";

import { CloudUpload, History, type LucideIcon, WifiOff } from "lucide-react";
import { useParams, usePathname, useSearchParams } from "next/navigation";
import {
  type ReactNode,
  useEffect,
  useEffectEvent,
  useRef,
  useSyncExternalStore,
} from "react";
import { countWaiting, followOutboxes } from "@/features/offline/outboxes";
import { useCopyShown } from "@/features/offline/shown-copy";
import { waitingIn } from "@/features/offline/ticks";
import { useTicks } from "@/features/offline/use-ticks";
import {
  keptAs,
  latestHref,
  SAVED_PARAM,
  savedTime,
  useSavedAt,
} from "@/features/support/saved-copy";
import { begin, type KeepWhen, tellWorker } from "@/features/support/underway";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { CAUGHT_UP } from "./auto-refresh";
import { checkConnection, useConnected, useOutdated } from "./connection";
import { frost } from "./kit/day";
import { lastSave, SAVED } from "./save-failed";
import { useLasting } from "./use-lasting";

/** The page itself goes first, and its menu has to be complete. */
const AFTER_OPENING_MS = 1000;
/** Wait for a pause in typing before copying the open page again. */
const AFTER_A_SAVE_MS = 5000;
/** The other pages follow once nothing has changed for this long. */
const SETTLED_MS = 60_000;
/** Or after this, when the changes never stop. */
const AT_LATEST_MS = 10 * 60_000;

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
 * signal, and at once where it is slow. A small note says when there is no
 * signal, when what was done here is still to be sent, and when a copy is on
 * screen. Otherwise it says nothing.
 */
export function OfflineCopy() {
  const { spaceKey, tripId } = useParams<{
    spaceKey: string;
    tripId?: string;
  }>();
  const search = useSearchParams();
  const pathname = usePathname();
  const open = keptAs(pathname, search);
  const online = useConnected();
  // The copy was drawn before anybody asked for it, so it starts without this.
  const isTakenOver = useSyncExternalStore(
    still,
    () => true,
    () => false,
  );
  const asked = isTakenOver && search.has(SAVED_PARAM);
  const savedAt = useSavedAt(asked ? open : null);
  const ticks = waitingIn(useTicks(spaceKey).ticks);
  const ticked = new Set(ticks.map(({ itemId }) => itemId));
  const others = useSyncExternalStore(
    followOutboxes,
    () => countWaiting(spaceKey, ticked),
    () => 0,
  );
  const toSend = ticks.length + others;
  const late = useLasting(toSend > 0, LATE_MS);
  const copy = useCopyShown(open);
  const isCopy = useLasting(copy !== null, COPY_SHOWN_MS);
  const lacksASave = copy !== null && copy.getTime() < lastSave();
  const outdated = useOutdated();

  useEffect(() => {
    navigator.serviceWorker?.register("/sw.js").catch(() => {});
    // This page may itself be the copy, shown because nothing answered. The
    // phone doesn't know that: it only knows it has joined a network.
    void checkConnection();
  }, []);

  // On a copy the latest comes first. Nothing else gets in its way.
  const isLate = online && copy !== null;
  useEffect(() => (isLate ? begin("copies") : undefined), [isLate]);
  const mayKeep = online && !asked && !isLate;
  useKeeping({ mayKeep, open, spaceKey, tripId });

  if (!online) {
    return (
      <Note icon={WifiOff}>
        No signal
        <span className="font-medium">
          {toSend > 0
            ? `${changesToSend(toSend)} later`
            : copy
              ? `Saved ${savedTime(copy)}`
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
        <a
          href={latestHref(pathname, search)}
          className="-my-2 py-2 underline underline-offset-4"
        >
          Show the latest
        </a>
      </Note>
    );
  }
  if (copy && (isCopy || lacksASave)) {
    return (
      <Note icon={History}>
        {lacksASave
          ? "Without your last change"
          : `Saved copy, ${savedTime(copy)}`}
        {!outdated && <span className="font-medium">Getting the latest</span>}
      </Note>
    );
  }
  if (late) return <Note icon={CloudUpload}>{changesToSend(toSend)}</Note>;
  return null;
}

/**
 * Has the worker bring the copies up to date: the open page when it opens and
 * right after a change, and the others once the changes have stopped, on
 * whichever page that is.
 */
function useKeeping({
  mayKeep,
  open,
  spaceKey,
  tripId,
}: {
  mayKeep: boolean;
  open: string;
  spaceKey: string;
  tripId: string | undefined;
}) {
  // The open page first, then its trip, before any other trip. The worker
  // finds the rest by their links, but some of these are linked only from
  // panels that are still closed.
  const left = useRef(new Set<string>());
  const keep = useEffectEvent((when: KeepWhen) => {
    const pages = tripId
      ? TRIP_PAGES.map((page) => page(spaceKey, tripId))
      : [];
    navigator.serviceWorker?.ready
      .then(({ active }) => {
        tellWorker(
          {
            type: "keep",
            open,
            left: [...left.current],
            pages: [...pages, ...inTheMenu()],
            when,
          },
          active,
        );
        left.current.clear();
      })
      // A page left while it waits has nothing to keep any more. The next one
      // asks again.
      .catch(() => {});
  });

  useEffect(() => {
    if (!mayKeep) return;
    let soon = setTimeout(() => keep("opened"), AFTER_OPENING_MS);
    let isBehind = false;
    const changed = () => {
      isBehind = true;
      clearTimeout(soon);
      soon = setTimeout(() => {
        isBehind = false;
        keep("saved");
      }, AFTER_A_SAVE_MS);
    };
    window.addEventListener(SAVED, changed);
    window.addEventListener(CAUGHT_UP, changed);
    return () => {
      // Its copy may be from before anything was on the page.
      if (isBehind) left.current.add(open);
      clearTimeout(soon);
      window.removeEventListener(SAVED, changed);
      window.removeEventListener(CAUGHT_UP, changed);
    };
  }, [mayKeep, open]);

  // This goes on from page to page.
  // biome-ignore lint/correctness/useExhaustiveDependencies: each household anew
  useEffect(() => {
    if (!mayKeep) return;
    let changedAt = 0;
    // Until it has settled once, nobody knows what the last visit left behind.
    let isOwed = true;
    const settle = () => {
      changedAt = 0;
      isOwed = false;
      keep("settled");
    };
    let later = setTimeout(settle, SETTLED_MS);
    const changed = () => {
      isOwed = true;
      changedAt ||= Date.now();
      const left = changedAt + AT_LATEST_MS - Date.now();
      clearTimeout(later);
      later = setTimeout(settle, Math.min(SETTLED_MS, left));
    };
    // Putting the phone away is often the last thing before losing signal.
    const leaving = () => {
      if (document.visibilityState !== "hidden" || !isOwed) return;
      isOwed = false;
      keep("leaving");
    };
    window.addEventListener(SAVED, changed);
    window.addEventListener(CAUGHT_UP, changed);
    document.addEventListener("visibilitychange", leaving);
    return () => {
      clearTimeout(later);
      window.removeEventListener(SAVED, changed);
      window.removeEventListener(CAUGHT_UP, changed);
      document.removeEventListener("visibilitychange", leaving);
    };
  }, [mayKeep, spaceKey]);
}

const changesToSend = (count: number) =>
  `${count} ${count === 1 ? "change" : "changes"} to send`;

/** Longer than sending takes on an ordinary line, which needs no word. */
const LATE_MS = 5000;
/** The same for bringing a copy up to date. */
const COPY_SHOWN_MS = 2000;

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
