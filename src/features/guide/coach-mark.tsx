"use client";

import { X } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  Popover,
  PopoverAnchor,
  PopoverArrow,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
} from "@/components/ui/popover";

/** What one note says. */
export type Note = {
  /** The small line on top: which guide this is. */
  eyebrow: string;
  title: string;
  body: string;
  /** The control it points at. Null: the note stands by itself. */
  target: HTMLElement | null;
  /** The buttons under the words. The main one carries `data-primary`. */
  actions: ReactNode;
};

const SIDES: Record<string, "top" | "right" | "bottom" | "left"> = {
  top: "top",
  right: "right",
  bottom: "bottom",
  left: "left",
};

/** Room left around a control inside the light. */
const HALO = 6;
/** How long the light takes to open on a control. */
const OPEN_MS = 260;
/** The dimmed screen, and the same with a bright rim round a lit control. */
const DIM = "shadow-[0_0_0_200vmax_rgb(14_16_32/0.45)]";
const LIT =
  "shadow-[0_0_0_2px_rgb(255_255_255/0.9),0_0_0_200vmax_rgb(14_16_32/0.45)]";

/**
 * The guide's one way of speaking: the screen dims, a light opens on one
 * control, and a small note beside it says what the control is for. While it
 * is up nothing behind it can be pressed, so a stray tap never loses the
 * place; Escape or the close button ends it.
 *
 * It stays mounted from the first note of a guide to the last. Between two
 * notes (`note` is null while the next control is found) the screen stays
 * dim, so moving to another area reads as one motion, not a flash.
 */
export function CoachMark({
  note,
  onClose,
}: {
  note: Note | null;
  onClose: () => void;
}) {
  const light = useRef<HTMLDivElement>(null);
  // Where a note sits when it has nothing to point at: low on a phone, where
  // a thumb is, and around the middle of anything wider.
  const [resting, setResting] = useState<HTMLDivElement | null>(null);
  const content = useRef<HTMLDivElement>(null);
  // The last note stays in the bubble while it fades out.
  const last = useRef(note);
  if (note) last.current = note;
  const shown = note ?? last.current;

  const target = note?.target ?? null;
  const anchor = target ?? resting;

  // The light: closed to a point at the control's middle, then open to fit
  // it, then held to it frame by frame so it stays put when the page scrolls.
  useEffect(() => {
    const el = light.current;
    const on = target ?? resting;
    if (!el || !on) return;
    const put = (box: DOMRect, halo: number) => {
      el.style.left = `${box.left - halo}px`;
      el.style.top = `${box.top - halo}px`;
      el.style.width = `${box.width + 2 * halo}px`;
      el.style.height = `${box.height + 2 * halo}px`;
    };
    const first = on.getBoundingClientRect();
    el.style.transitionDuration = "0ms";
    el.style.borderRadius = target
      ? `max(calc(${getComputedStyle(target).borderRadius || "0px"} + ${HALO}px), 14px)`
      : "0px";
    put(
      new DOMRect(
        first.left + first.width / 2,
        first.top + first.height / 2,
        0,
        0,
      ),
      0,
    );
    let settle: ReturnType<typeof setTimeout>;
    let frame = requestAnimationFrame(() => {
      el.style.transitionDuration = `${OPEN_MS}ms`;
      settle = setTimeout(() => {
        el.style.transitionDuration = "0ms";
      }, OPEN_MS + 20);
      const follow = () => {
        put(on.getBoundingClientRect(), target ? HALO : 0);
        frame = requestAnimationFrame(follow);
      };
      follow();
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(settle);
    };
  }, [target, resting]);

  // Every new note hands the keyboard its main button. Opening the bubble
  // does that too (below); this is for a note that follows another on the
  // same screen, where the bubble never closes in between.
  const noteKey = note ? `${note.eyebrow}\n${note.title}` : null;
  useEffect(() => {
    if (noteKey === null) return;
    const frame = requestAnimationFrame(() =>
      content.current
        ?.querySelector<HTMLElement>("[data-primary]")
        ?.focus({ preventScroll: true }),
    );
    return () => cancelAnimationFrame(frame);
  }, [noteKey]);

  // A note goes under its control, or over it when there is no room. A
  // control in a side menu says so itself (`data-tour-side`), so its note
  // sits beside the menu instead of on top of it.
  const side =
    target === null
      ? "top"
      : (SIDES[target.dataset.tourSide ?? ""] ?? "bottom");

  return (
    <>
      {/* Catches every tap, so nothing behind the note can be pressed. */}
      <div aria-hidden className="fixed inset-0 z-[60]" />
      <div
        ref={light}
        aria-hidden
        className={`pointer-events-none fixed z-[60] transition-[left,top,width,height] ease-out ${
          target ? LIT : DIM
        }`}
      />
      <div
        ref={setResting}
        aria-hidden
        className="pointer-events-none fixed bottom-28 left-1/2 size-0 sm:top-[58%] sm:bottom-auto"
      />
      <Popover
        open={note !== null && anchor !== null}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      >
        <PopoverAnchor virtualRef={{ current: anchor }} />
        {shown && (
          <PopoverContent
            ref={content}
            side={side}
            sideOffset={target ? HALO + 10 : 0}
            collisionPadding={12}
            arrowPadding={20}
            className="z-[70] w-[min(22rem,calc(100vw-1.5rem))] rounded-3xl p-5"
            // A tap on the dimmed screen is a miss, not a goodbye.
            onInteractOutside={(event) => event.preventDefault()}
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              content.current
                ?.querySelector<HTMLElement>("[data-primary]")
                ?.focus({ preventScroll: true });
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <p className="eyebrow pt-1">{shown.eyebrow}</p>
              <button
                type="button"
                aria-label="Close"
                className="-mt-2.5 -mr-2.5 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-accent"
                onClick={onClose}
              >
                <X className="size-5" aria-hidden />
              </button>
            </div>
            <PopoverTitle className="font-display text-2xl leading-tight font-normal">
              {shown.title}
            </PopoverTitle>
            <PopoverDescription className="mt-1.5 text-foreground">
              {shown.body}
            </PopoverDescription>
            {shown.actions}
            {shown.target && <PopoverArrow width={18} height={9} />}
          </PopoverContent>
        )}
      </Popover>
    </>
  );
}

/** The foot of a step: where you are in the guide, and the way on. */
export function StepActions({
  index,
  count,
  onBack,
  onNext,
}: {
  index: number;
  count: number;
  onBack: () => void;
  onNext: () => void;
}) {
  const last = index === count - 1;
  return (
    <div className="mt-4 flex min-h-11 items-center justify-between gap-3">
      {count > 1 ? (
        <p className="flex items-center gap-2.5">
          <span aria-hidden className="flex items-center gap-1">
            {Array.from({ length: count }, (_, step) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: the dots are only ever their own position
                key={step}
                className={`h-1.5 rounded-full transition-[width] duration-200 ${
                  step === index
                    ? "w-4 bg-foreground"
                    : step < index
                      ? "w-1.5 bg-foreground/45"
                      : "w-1.5 bg-foreground/15"
                }`}
              />
            ))}
          </span>
          <span className="label-tiny text-muted-foreground">
            {index + 1} of {count}
          </span>
        </p>
      ) : (
        <span />
      )}
      <div className="flex items-center gap-1">
        {index > 0 && (
          <button
            type="button"
            className="btn px-3.5 text-muted-foreground hover:bg-accent"
            onClick={onBack}
          >
            Back
          </button>
        )}
        <button
          type="button"
          data-primary
          className="btn btn-primary"
          onClick={onNext}
        >
          {last ? (count > 1 ? "Done" : "Got it") : "Next"}
        </button>
      </div>
    </div>
  );
}
