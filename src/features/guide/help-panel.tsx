"use client";

import { ChevronRight, Compass, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { type Area, type Guide, helpList, TOUR } from "./guides";

/**
 * Help: the tour, then every how-to as a plain row, the ones for the screen
 * you are on first. Picking a row closes the panel and shows that how-to on
 * the real screen. It is the same sheet as every other panel in the app.
 */
export function HelpPanel({
  area,
  tripOpen,
  onPick,
  onClose,
}: {
  /** The area on screen, whose how-tos are listed first. */
  area: Area | null;
  /** Without a trip open there is nothing to tour and little to point at. */
  tripOpen: boolean;
  onPick: (guide: Guide) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the click only closes on the backdrop; Escape closes a dialog natively
    <dialog
      ref={dialog}
      className="sheet"
      aria-labelledby="help-title"
      onClose={onClose}
      onClick={(event) => {
        // A click on the dialog element itself is a click on the backdrop.
        if (event.target === dialog.current) dialog.current.close();
      }}
    >
      <div className="p-5 sm:p-6">
        <header className="mb-2 flex items-center justify-between gap-4">
          <h2 id="help-title" className="font-display text-2xl">
            Help
          </h2>
          <button
            type="button"
            aria-label="Close"
            className="-mr-2 grid size-11 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-line/50"
            onClick={() => dialog.current?.close()}
          >
            <X className="size-5" />
          </button>
        </header>

        {tripOpen ? (
          <button
            type="button"
            className="btn btn-primary w-full justify-between px-5"
            onClick={() => onPick(TOUR)}
          >
            <span className="inline-flex items-center gap-2">
              <Compass className="size-5" aria-hidden />
              {TOUR.title}
            </span>
            <span className="label-tiny opacity-70">{TOUR.summary}</span>
          </button>
        ) : (
          <p className="text-muted-foreground">
            Open a trip to take the tour and see the how-tos for planning,
            outfits and packing.
          </p>
        )}

        {helpList(area, tripOpen).map((section) => (
          <section key={section.label} className="mt-5">
            <h3 className="eyebrow">{section.label}</h3>
            <ul className="mt-1 divide-y divide-border">
              {section.guides.map((guide) => (
                <li key={guide.id}>
                  <button
                    type="button"
                    className="-mx-2 flex min-h-14 w-[calc(100%+1rem)] cursor-pointer items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-accent active:bg-accent"
                    onClick={() => onPick(guide)}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{guide.title}</span>
                      <span className="block text-sm text-muted-foreground">
                        {guide.summary}
                      </span>
                    </span>
                    <ChevronRight
                      className="size-4 shrink-0 text-muted-foreground"
                      aria-hidden
                    />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </dialog>
  );
}
