"use client";

import { ChevronDown, Lightbulb } from "lucide-react";
import Image from "next/image";
import { type RefObject, useLayoutEffect, useState } from "react";
import { DragPiece, useCarried, useDropTarget } from "@/components/kit/motion";
import { QuickAdd } from "@/components/quick-add";
import { cn } from "@/lib/utils";
import { IDEA, type Idea, PLAN, SHELF } from "./ideas";

/** How much of the page's foot the open tray takes. */
const ROOM = "11.5rem";

/**
 * Things they want to do that have no day yet. Closed it is one small button
 * above the bar. Open it is a tray to type in, with a row of ideas to tap or
 * to pull up onto a day. While a plan is in the hand it is where to put it
 * back.
 */
export function IdeaTray({
  ideas,
  handle,
  onAdd,
  onAsk,
}: {
  ideas: Idea[];
  handle: RefObject<HTMLButtonElement | null>;
  onAdd: (input: string) => Promise<unknown>;
  /** Asks where an idea goes. */
  onAsk: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const carried = useCarried();
  const shelf = useDropTarget(SHELF, [PLAN]);

  // The days and the notices keep clear of it.
  useLayoutEffect(() => {
    if (!open) return;
    const page = document.documentElement.style;
    page.setProperty("--tray", ROOM);
    return () => {
      page.removeProperty("--tray");
    };
  }, [open]);

  return (
    <section
      aria-label="Ideas"
      className={cn(
        "pointer-events-none fixed inset-x-0 bottom-[calc(var(--frame-bottom)+0.5rem)] z-20 mx-auto max-w-2xl px-2.5 transition duration-200 md:bottom-4",
        // An idea on its way up needs to see the days.
        carried?.type === IDEA && "translate-y-1/2 opacity-40",
      )}
    >
      <span
        ref={shelf.ref}
        className={cn(
          "pointer-events-none absolute inset-x-2.5 bottom-0 grid h-16 place-items-center rounded-[1.375rem] border-2 border-dashed border-[#302c7c] bg-white/94 text-[0.95rem] font-extrabold text-[#302c7c] shadow-lg",
          !shelf.armed && "invisible",
          shelf.over && "border-solid bg-[#e4e2ff]",
        )}
      >
        Back to ideas
      </span>
      <div
        className={cn(
          open
            ? "pointer-events-auto rounded-[1.375rem] border border-white/85 bg-white/92 pt-2 pb-2.5 text-[#111114] shadow-[0_18px_40px_-18px_rgb(34_30_90/0.7)] backdrop-blur-md"
            : "w-fit",
          shelf.armed && "invisible",
        )}
      >
        <div className={open ? "flex items-center gap-2 px-3" : ""}>
          <button
            ref={handle}
            type="button"
            aria-expanded={open}
            data-tour="ideas"
            onClick={() => setOpen(!open)}
            className={cn(
              "press pointer-events-auto flex min-h-11 cursor-pointer items-center gap-2 text-[0.95rem] font-extrabold text-[#111114]",
              open
                ? "shrink-0"
                : "rounded-[1.125rem] border border-white/90 bg-white/90 px-3.5 shadow-[0_10px_24px_-12px_rgb(34_30_90/0.7)]",
            )}
          >
            <Lightbulb
              className="size-5 text-[#302c7c]"
              strokeWidth={2.2}
              aria-hidden
            />
            Ideas
            {ideas.length > 0 && (
              <span className="min-w-6 rounded-lg bg-[#302c7c] px-1.5 text-center text-[0.8125rem] leading-6 text-white tabular-nums">
                {ideas.length}
              </span>
            )}
            <ChevronDown
              className={cn(
                "size-4.5 transition-transform",
                !open && "rotate-180",
              )}
              strokeWidth={2.4}
              aria-hidden
            />
          </button>
          {open && (
            <div className="min-w-0 flex-1">
              <QuickAdd
                onAdd={onAdd}
                label="Something you want to do"
                placeholder="Add an idea"
                leads
              />
            </div>
          )}
        </div>
        {open &&
          (ideas.length === 0 ? (
            <p className="as-typed px-3.5 pt-3 pb-2 text-sm leading-5 font-semibold text-[#4a4a55]">
              Write down what you want to do. Drag it onto a day once you know
              when, or tap it to see where it fits.
            </p>
          ) : (
            <ul
              aria-label="Ideas without a day"
              className="flex items-start gap-1.5 overflow-x-auto overscroll-x-contain scroll-px-3 px-3 pt-2.5 [scrollbar-width:none]"
            >
              {ideas.map(({ id, title, picture }) => (
                <li key={id} className="shrink-0">
                  <DragPiece
                    id={id}
                    type={IDEA}
                    axis="x"
                    onActivate={() => onAsk(id)}
                    aria-haspopup="dialog"
                    className="press w-23 cursor-grab text-center"
                  >
                    <span className="grid h-14 place-items-center rounded-[0.9375rem] bg-white shadow-[0_6px_12px_-8px_rgb(34_30_90/0.7)]">
                      <Image
                        src={picture}
                        alt=""
                        unoptimized
                        className="size-11 object-contain"
                      />
                    </span>
                    <span className="as-typed mx-auto mt-1 line-clamp-2 w-fit max-w-full rounded-md bg-white/92 px-0.5 text-xs leading-[0.9375rem] font-bold break-words">
                      {title}
                    </span>
                  </DragPiece>
                </li>
              ))}
            </ul>
          ))}
      </div>
    </section>
  );
}
