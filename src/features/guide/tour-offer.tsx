"use client";

import { X } from "lucide-react";
import { useSyncExternalStore } from "react";
import { currentToast, subscribeToasts } from "@/components/kit/toast-store";
import { WELCOME } from "./guides";

/**
 * The tour, offered in one line above the path. It dims nothing and
 * takes no focus, so whoever has something to do simply does it, and it stays
 * until it is answered. A notice of the app goes first: two lines would be
 * one too many.
 */
export function TourOffer({
  onAccept,
  onDecline,
}: {
  onAccept: () => void;
  onDecline: () => void;
}) {
  const notice = useSyncExternalStore(
    subscribeToasts,
    currentToast,
    () => null,
  );
  if (notice) return null;
  return (
    <aside
      aria-label="Tour"
      className="fixed inset-x-0 top-[calc(var(--frame-top)+0.5rem)] z-30 mx-auto flex w-fit max-w-[calc(100vw-1.25rem)] animate-in items-center gap-1 rounded-full border border-glass-border bg-glass-strong py-1 pr-1 pl-4 shadow-(--glass-shadow) duration-200 fade-in-0"
    >
      <p className="pr-2 text-[0.9375rem] font-semibold">{WELCOME.title}</p>
      <button
        type="button"
        className="press min-h-10 cursor-pointer rounded-full bg-primary px-4 text-[0.9375rem] font-semibold text-primary-foreground"
        onClick={onAccept}
      >
        {WELCOME.accept}
      </button>
      <button
        type="button"
        aria-label={WELCOME.decline}
        className="press relative grid size-10 shrink-0 cursor-pointer place-items-center rounded-full before:absolute before:-inset-0.5 hover:bg-foreground/6"
        onClick={onDecline}
      >
        <X className="size-5" strokeWidth={2.4} aria-hidden />
      </button>
    </aside>
  );
}
