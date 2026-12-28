"use client";

import { WifiOff } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { useConnected } from "./connection";
import { SAVED } from "./save-failed";

/** Wait for a pause in typing before copying the trip again. */
const AFTER_A_SAVE_MS = 5000;

function keep(paths: string[]) {
  navigator.serviceWorker?.ready.then((worker) =>
    worker.active?.postMessage({ type: "keep", urls: paths }),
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

  useEffect(() => {
    navigator.serviceWorker?.register("/sw.js").catch(() => {});
  }, []);

  useEffect(() => {
    if (!online) return;
    // The open page first, so its trip is kept before any other.
    const copy = () => keep([pathname, spacePath]);
    copy();
    let waiting: ReturnType<typeof setTimeout>;
    const later = () => {
      clearTimeout(waiting);
      waiting = setTimeout(copy, AFTER_A_SAVE_MS);
    };
    window.addEventListener(SAVED, later);
    return () => {
      clearTimeout(waiting);
      window.removeEventListener(SAVED, later);
    };
  }, [online, pathname, spacePath]);

  if (online) return null;
  return (
    <output
      data-offline
      className="sticky top-0 z-40 flex items-center justify-center gap-2 bg-ink px-4 py-2 text-center text-sm font-medium text-white"
    >
      <WifiOff className="size-4 shrink-0" aria-hidden />
      No signal. This is the copy saved on this device. Changes need a
      connection.
    </output>
  );
}
