"use client";

import { ChevronRight, Compass, Search, X } from "lucide-react";
import { useRef, useState } from "react";
import { PANEL_TITLE } from "@/components/kit/small-panel";
import { useKeysFirst } from "@/components/use-keys-first";
import { hasClosed, useModal } from "@/components/use-modal";
import { useAboveKeyboard } from "@/features/add-plan/use-keyboard";
import { areaUnder } from "@/features/navigation/area-under";
import { cn } from "@/lib/utils";
import { CloseButton } from "./close-button";
import { type Area, type Guide, helpList, needsTrip, TOUR } from "./guides";
import { searchGuides } from "./search";

/**
 * Help: a line to search in, the tour, then every how-to as a plain row, the
 * ones for the screen you are on first. While something is typed, only the
 * how-tos that fit it. Picking a row closes the panel and shows that how-to on
 * the real screen. It is the same sheet as every other panel in the app.
 */
export function HelpPanel({
  area,
  tripOpen,
  without,
  onPick,
  onClose,
}: {
  /** The area on screen, whose how-tos are listed first. */
  area: Area | null;
  /** Without a trip open there is nothing to tour and little to point at. */
  tripOpen: boolean;
  /** How-tos for something this copy of the app doesn't have. */
  without: string[];
  onPick: (guide: Guide) => void;
  onClose: () => void;
}) {
  const dialog = useModal();
  useAboveKeyboard(dialog, true);
  const keys = useKeysFirst();
  const [typed, setTyped] = useState("");

  // It searches all of them, so it can say that one waits inside a trip.
  const inTrips = helpList(area, true, without).flatMap(({ guides }) => guides);
  const fitting = searchGuides(typed, [TOUR, ...inTrips]);
  const found = fitting?.filter((guide) => tripOpen || !needsTrip(guide));

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the click only closes on the backdrop; Escape closes a dialog natively
    <dialog
      ref={dialog}
      // As tall as it may be while it searches: it stands on the bottom edge, so
      // a shorter list would move the line away from under her thumb.
      className={cn("sheet", found && "max-lg:h-dvh", tripOpen && "has-menu")}
      data-stays-on-keys
      aria-labelledby="help-title"
      onPointerDownCapture={keys.look}
      onClose={(event) => {
        if (hasClosed(event)) onClose();
      }}
      onClick={(event) => {
        // A click on the dialog element itself is a click on the backdrop.
        if (event.target !== dialog.current || keys.wereUp()) return;
        const area = areaUnder(event);
        dialog.current.close();
        area?.click();
      }}
    >
      {/* It fills the panel, or a tap below a short list would be one beside it. */}
      <div className="min-h-full p-5 sm:p-6">
        <header className="mb-2 flex items-center justify-between gap-4">
          <h2 id="help-title" className={PANEL_TITLE}>
            Help
          </h2>
          <CloseButton onClick={() => dialog.current?.close()} />
        </header>

        <SearchLine typed={typed} onType={setTyped} />

        {found ? (
          <Found guides={found} inTrip={fitting?.[0]} onPick={onPick} />
        ) : (
          <>
            {tripOpen ? (
              <button
                type="button"
                className="btn btn-primary min-h-12 w-full justify-between px-4"
                onClick={() => onPick(TOUR)}
              >
                <span className="inline-flex items-center gap-2">
                  <Compass className="size-5" aria-hidden />
                  {TOUR.title}
                </span>
                <span className="text-xs font-medium opacity-75">
                  {TOUR.summary}
                </span>
              </button>
            ) : (
              <p className="text-muted-foreground">
                Open a trip to take the tour and see the how-tos for planning,
                outfits and packing.
              </p>
            )}
            {helpList(area, tripOpen, without).map((section) => (
              <section key={section.label} className="mt-5">
                <h3 className="text-sm font-bold text-muted-foreground">
                  {section.label}
                </h3>
                <Rows guides={section.guides} onPick={onPick} />
              </section>
            ))}
          </>
        )}
      </div>
    </dialog>
  );
}

/** Where to type what to look for. The list below follows every letter. */
function SearchLine({
  typed,
  onType,
}: {
  typed: string;
  onType: (typed: string) => void;
}) {
  const line = useRef<HTMLInputElement>(null);
  return (
    <search className="mb-3 block">
      <form
        className="relative"
        onSubmit={(event) => {
          event.preventDefault();
          // The list is there already: only the keyboard has to go.
          line.current?.blur();
        }}
      >
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <input
          ref={line}
          value={typed}
          onChange={(event) => onType(event.target.value)}
          aria-label="Search Help"
          placeholder="Search, like “suitcase”"
          enterKeyHint="search"
          autoComplete="off"
          className="input px-11"
        />
        {typed && (
          <button
            type="button"
            aria-label="Clear the search"
            title="Clear the search"
            className="press absolute top-1/2 right-0.5 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-lg"
            onClick={() => {
              onType("");
              line.current?.focus();
            }}
          >
            <X className="size-[18px]" aria-hidden />
          </button>
        )}
      </form>
    </search>
  );
}

/** What fits the words, the best one first. */
function Found({
  guides,
  inTrip,
  onPick,
}: {
  guides: Guide[];
  /** The best one of all, which may need a trip open. */
  inTrip?: Guide;
  onPick: (guide: Guide) => void;
}) {
  const count = guides.length;
  return (
    <section>
      <output className="block text-sm font-bold text-muted-foreground">
        {count === 0 && (inTrip ? "Inside a trip" : "Nothing found")}
        {count === 1 && "1 how-to"}
        {count > 1 && `${count} how-tos`}
      </output>
      {count > 0 ? (
        <Rows guides={guides} onPick={onPick} />
      ) : (
        <p className="mt-1">
          {inTrip
            ? `Open a trip first. “${inTrip.title}” is in there.`
            : "Try one plain word, like “hotel”, “bag” or “move”."}
        </p>
      )}
    </section>
  );
}

function Rows({
  guides,
  onPick,
}: {
  guides: Guide[];
  onPick: (guide: Guide) => void;
}) {
  return (
    <ul className="mt-1 divide-y divide-border">
      {guides.map((guide) => (
        <li key={guide.id}>
          <button
            type="button"
            className="-mx-2 flex min-h-14 w-[calc(100%+1rem)] cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-accent active:bg-accent"
            onClick={() => onPick(guide)}
          >
            <span className="min-w-0 flex-1">
              <span className="block font-bold">{guide.title}</span>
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
  );
}
