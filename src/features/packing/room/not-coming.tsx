"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { setComing } from "../actions";
import { filterByWho } from "../group";
import { droppedOf } from "../leg";
import { usePacking } from "../selection";
import { artFor } from "./thing-art";
import { useRoom } from "./view-state";

/** Opened at the foot of a list, it would be under the count there. */
const intoView = (list: HTMLElement | null) =>
  list?.scrollIntoView({ block: "nearest" });

/**
 * What somebody said is not coming, as one line under the list that opens. It
 * is out of every count, and one tap puts a thing back on the list.
 */
export function NotComing() {
  const { spaceKey, gone, run } = usePacking();
  const { state } = useRoom();
  const [open, setOpen] = useState(false);
  const things = filterByWho(gone, state.who);
  if (things.length === 0) return null;
  return (
    <section className="border-t border-border" aria-label="Not coming">
      <button
        type="button"
        aria-expanded={open}
        className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 text-left text-sm text-muted-foreground hover:text-foreground"
        onClick={() => setOpen(!open)}
      >
        <span className="flex-1">{things.length} not coming</span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 motion-safe:transition-transform",
            open && "rotate-180",
          )}
          aria-hidden
        />
      </button>
      {open && (
        <ul ref={intoView} className="scroll-mb-44 pb-2">
          {things.map((item) => (
            <li key={item.id} className="flex min-h-13 items-center gap-3">
              <span className="grid h-9 w-10 shrink-0 opacity-60" aria-hidden>
                {artFor(item).picture}
              </span>
              <span className="min-w-0 flex-1 leading-5">
                <span className="line-clamp-2 break-words font-semibold">
                  {item.name}
                </span>
                {item.home === "used_up" && (
                  <span className="block text-[13px] text-muted-foreground">
                    Used up
                  </span>
                )}
              </span>
              <button
                type="button"
                aria-label={`Bring ${item.name}`}
                className="min-h-11 shrink-0 cursor-pointer rounded-full px-3 text-sm font-bold underline underline-offset-4 hover:bg-foreground/5"
                onClick={() => {
                  const was = droppedOf([item]);
                  run(
                    `${item.name} is coming after all`,
                    () => setComing(spaceKey, was, true, true),
                    () => setComing(spaceKey, was, false),
                  );
                }}
              >
                Bring it
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
