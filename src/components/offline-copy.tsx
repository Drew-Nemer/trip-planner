"use client";

import { History, type LucideIcon, WifiOff } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { type ReactNode, useEffect } from "react";
import {
  SAVED_PARAM,
  savedTime,
  useSavedAt,
} from "@/features/support/saved-copy";
import { checkConnection, useConnected } from "./connection";
import { SAVED } from "./save-failed";

/** Wait for a pause in typing before copying the open page again. */
const AFTER_A_SAVE_MS = 5000;
/** The other pages follow once the changes have stopped for a while. */
const AFTER_THE_LAST_SAVE_MS = 45_000;

/** `changed` says the copies of the other pages are out of date too. */
function keep(paths: string[], changed = false) {
  navigator.serviceWorker?.ready.then((worker) =>
    worker.active?.postMessage({ type: "keep", urls: paths, changed }),
  );
}

/**
 * Keeps a copy of the household's trips on this device so they open with no
 * signal, and says so when that copy is what is on screen. The copy is taken
 * when a page opens and again shortly after each change.
 */
export function OfflineCopy() {
  const pathname = usePathname();
  // The household's own page: "/s/<key>", the start of every page in it.
  const spacePath = pathname.split("/").slice(0, 3).join("/");
  const online = useConnected();
  const asked = useSearchParams().has(SAVED_PARAM);
  const savedAt = useSavedAt(asked ? pathname : null);

  useEffect(() => {
    navigator.serviceWorker?.register("/sw.js").catch(() => {});
    // This page may itself be the copy, shown because nothing answered. The
    // phone doesn't know that: it only knows it has joined a network.
    void checkConnection();
  }, []);

  useEffect(() => {
    if (!online || asked) return;
    // The open page first, so its trip is kept before any other.
    const paths = [pathname, spacePath];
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
  }, [online, asked, pathname, spacePath]);

  if (!online) {
    return (
      <Banner icon={WifiOff}>
        No signal. This is the copy saved on this device. Changes need a
        connection.
      </Banner>
    );
  }
  if (asked) {
    return (
      <Banner icon={History}>
        Saved copy{savedAt && ` from ${savedTime(savedAt)}`}.{" "}
        {/* A full load on purpose: the copy must not be patched up. */}
        <a href={pathname} className="underline underline-offset-4">
          Show the latest
        </a>
      </Banner>
    );
  }
  return null;
}

function Banner({
  icon: Icon,
  children,
}: {
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <output
      data-offline
      className="sticky top-0 z-40 flex items-center justify-center gap-2 bg-ink px-4 py-2 text-center text-sm font-medium text-white"
    >
      <Icon className="size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </output>
  );
}
