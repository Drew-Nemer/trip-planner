"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useConnected, useOutdated } from "@/components/connection";
import { frost } from "@/components/kit/day";
import { currentToast, subscribeToasts } from "@/components/kit/toast-store";
import { cn } from "@/lib/utils";
import { ticket } from "./objects";
import { isSavedCopy, latestHref } from "./saved-copy";
import { isSaving, tellWorker } from "./underway";
import { useSaving } from "./use-saving";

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

/**
 * Says that a newer version of the app is ready, and waits for a tap. The
 * page never reloads under her fingers. Only when the app comes back from
 * the background, with nothing half typed, does it take the new one quietly.
 * It lies where Undo comes up, so it lets the notice with that go first.
 */
export function NewVersion() {
  const outdated = useOutdated();
  const online = useConnected();
  const [later, setLater] = useState(false);
  const [loading, setLoading] = useState(false);
  const saving = useSaving();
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

  if (!outdated || !online || later || isTold) return null;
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
