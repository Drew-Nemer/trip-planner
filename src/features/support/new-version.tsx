"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useConnected, useOutdated } from "@/components/connection";
import { frost } from "@/components/kit/day";
import { currentToast, subscribeToasts } from "@/components/kit/toast-store";
import { readStored, store } from "@/features/navigation/storage";
import { isAnythingWaiting } from "@/features/offline/forget";
import { copyShown } from "@/features/offline/shown-copy";
import { cn } from "@/lib/utils";
import { ticket } from "./objects";
import { isSavedCopy, latestHref } from "./saved-copy";
import { isSaving, isUnderway, tellWorker } from "./underway";
import { useSaving } from "./use-saving";
import { wouldLoad } from "./would-load";

type Field = HTMLInputElement | HTMLTextAreaElement;

/**
 * Whether anything is being saved, open, half typed or can still be undone,
 * which a reload would lose. The fields can't tell this themselves: React also moves a field's
 * starting value along while someone types.
 */
function busy(typedIn: Set<Field>): boolean {
  if (isSaving()) return true;
  if (document.querySelector("dialog[open]")) return true;
  if (currentToast()?.action) return true;
  return [...typedIn].some(
    (field) => field.isConnected && field.offsetParent && field.value !== "",
  );
}

/**
 * Loads the page from the app itself. A saved copy is still the old version,
 * and right after a release the app takes longer than it has to otherwise.
 */
function loadNewest() {
  tellWorker({ type: "newest" });
  const { pathname, search } = location;
  if (!isSavedCopy()) location.reload();
  else location.replace(latestHref(pathname, new URLSearchParams(search)));
}

/** There once the app took a newer version by itself, until it is closed. */
const TOOK_NEWEST = "took-newest";

/**
 * Whether the page is the phone's copy, and nobody did more than look at it.
 * A browser that doesn't tell counts as touched.
 */
const isUntouchedCopy = () =>
  copyShown() !== null &&
  navigator.userActivation?.hasBeenActive === false &&
  !isUnderway() &&
  !isAnythingWaiting();

/**
 * A copy from before a release can't bring itself up to date (`AutoRefresh`),
 * and would show an old list until somebody taps. One that has only just
 * opened has nothing to lose, so it takes the newer version by itself: once,
 * and only when that would come. Says whether it is trying.
 */
function useNewestOverCopy(isWanted: boolean): boolean {
  const [isTrying, setTrying] = useState(false);
  useEffect(() => {
    if (!isWanted || !isUntouchedCopy()) return;
    if (readStored("sessionStorage", TOOK_NEWEST)) return;
    let current = true;
    // Whoever starts on the old page after all stays on it.
    const stay = () => {
      window.stop();
      setTrying(false);
    };
    setTrying(true);
    wouldLoad().then((would) => {
      if (!current) return;
      if (would && isUntouchedCopy()) {
        store("sessionStorage", TOOK_NEWEST, "yes");
        // Without a place to say so, it could go on for ever.
        if (readStored("sessionStorage", TOOK_NEWEST)) {
          document.addEventListener("pointerdown", stay, { once: true });
          return loadNewest();
        }
      }
      setTrying(false);
    });
    return () => {
      current = false;
      setTrying(false);
      document.removeEventListener("pointerdown", stay);
    };
  }, [isWanted]);
  return isTrying;
}

/**
 * Says that a newer version of the app is ready, and waits for a tap. The
 * page never reloads under her fingers. Only when the app comes back from
 * the background, with nothing half typed, or has just opened on an old copy,
 * does it take the new one quietly.
 * It lies where Undo comes up, so it lets the notice with that go first.
 */
export function NewVersion() {
  const outdated = useOutdated();
  const online = useConnected();
  const [later, setLater] = useState(false);
  const [loading, setLoading] = useState(false);
  const saving = useSaving();
  const isTrying = useNewestOverCopy(outdated && online);
  const isTold = useSyncExternalStore(
    subscribeToasts,
    () => currentToast() !== null,
    () => false,
  );

  const typedIn = useRef(new Set<Field>());

  useEffect(() => {
    const typed = ({ target }: Event) => {
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement
      ) {
        typedIn.current.add(target);
      }
    };
    document.addEventListener("input", typed);
    return () => document.removeEventListener("input", typed);
  }, []);

  useEffect(() => {
    if (!outdated) return;
    const returned = () => {
      if (document.visibilityState !== "visible") return;
      if (!busy(typedIn.current)) location.reload();
    };
    document.addEventListener("visibilitychange", returned);
    return () => document.removeEventListener("visibilitychange", returned);
  }, [outdated]);

  if (!outdated || !online || later || isTold || isTrying) return null;
  return (
    <output
      className={cn(
        frost("open"),
        "fixed inset-x-4 bottom-[calc(var(--frame-bottom)+0.75rem)] z-30 mx-auto flex max-w-sm items-center gap-3 rounded-2xl p-2.5 text-sm",
      )}
    >
      {/* biome-ignore lint/performance/noImgElement: a small drawing that ships with the app */}
      <img src={ticket.src} alt="" aria-hidden className="size-11" />
      <span className="min-w-0 flex-1 font-semibold">
        A newer version is ready
      </span>
      {!loading && (
        <button
          type="button"
          className="min-h-11 cursor-pointer px-1 font-medium text-muted-foreground"
          onClick={() => setLater(true)}
        >
          Later
        </button>
      )}
      <button
        type="button"
        className="btn btn-primary px-4"
        disabled={saving || loading}
        onClick={() => {
          setLoading(true);
          loadNewest();
        }}
      >
        {saving ? "Saving…" : loading ? "Loading…" : "Refresh"}
      </button>
    </output>
  );
}
