"use client";

import { useEffect, useState } from "react";
import { useConnected, useOutdated } from "@/components/connection";
import { frost } from "@/components/kit/day";
import { OBJECTS } from "@/features/pictures/set";
import { cn } from "@/lib/utils";

/** Whether anything is half typed or open, which a reload would lose. */
function busy(): boolean {
  if (document.querySelector("dialog[open]")) return true;
  const fields = document.querySelectorAll<
    HTMLInputElement | HTMLTextAreaElement
  >("input, textarea");
  return [...fields].some(
    (field) =>
      field.type !== "hidden" &&
      field.value !== field.defaultValue &&
      field.offsetParent !== null,
  );
}

/**
 * Says that a newer version of the app is ready, and waits for a tap. The
 * page never reloads under her fingers. Only when the app comes back from
 * the background, with nothing half typed, does it take the new one quietly.
 */
export function NewVersion() {
  const outdated = useOutdated();
  const online = useConnected();
  const [later, setLater] = useState(false);

  useEffect(() => {
    if (!outdated) return;
    const returned = () => {
      if (document.visibilityState === "visible" && !busy()) location.reload();
    };
    document.addEventListener("visibilitychange", returned);
    return () => document.removeEventListener("visibilitychange", returned);
  }, [outdated]);

  if (!outdated || !online || later) return null;
  return (
    <output
      className={cn(
        frost("open"),
        "fixed inset-x-4 bottom-[calc(var(--frame-bottom)+0.75rem)] z-30 mx-auto flex max-w-sm items-center gap-3 rounded-2xl p-2.5 text-sm",
      )}
    >
      {/* biome-ignore lint/performance/noImgElement: a small drawing that ships with the app */}
      <img src={OBJECTS.show.src} alt="" aria-hidden className="size-11" />
      <span className="min-w-0 flex-1 font-semibold">
        A newer version is ready
      </span>
      <button
        type="button"
        className="min-h-11 cursor-pointer px-1 font-medium text-muted-foreground"
        onClick={() => setLater(true)}
      >
        Later
      </button>
      <button
        type="button"
        className="btn btn-primary px-4"
        onClick={() => location.reload()}
      >
        Refresh
      </button>
    </output>
  );
}
