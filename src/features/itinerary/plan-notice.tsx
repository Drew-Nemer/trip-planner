"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { saved } from "@/components/save-failed";

type Notice = { text: string; undo?: () => Promise<unknown> };

/** Does something straight away, then says so and offers to undo it. */
type Run = (
  text: string,
  action: () => Promise<unknown>,
  undo?: () => Promise<unknown>,
) => void;

const NOTICE_MS = 7000;

const RunContext = createContext<Run | null>(null);

/** For a control on the Plan page that acts at once and can be undone. */
export function usePlanRun(): Run {
  const run = useContext(RunContext);
  if (!run) throw new Error("Used outside PlanNotices");
  return run;
}

/**
 * Wraps the Plan page and shows its "done, undo?" notice, the same strip the
 * packing page uses. It sits above the days, so it stays put when a plan
 * moves from one day to another.
 */
export function PlanNotices({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [, startTransition] = useTransition();
  const undoButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!notice) return;
    const hide = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(hide);
  }, [notice]);

  // A plan that moves takes the button that moved it along, and the
  // keyboard's place on the page with it. Undo is the next thing wanted, so
  // it gets the focus, but only when nothing else has it.
  useEffect(() => {
    if (!notice?.undo) return;
    const claim = () => {
      const active = document.activeElement;
      if (!active || active === document.body) undoButton.current?.focus();
    };
    claim();
    // Again once the page has finished redrawing the plan in its new place.
    const later = [setTimeout(claim, 150), setTimeout(claim, 500)];
    return () => later.forEach(clearTimeout);
  }, [notice]);

  const run = useCallback<Run>((text, action, undo) => {
    startTransition(async () => {
      if (await saved(action)) setNotice({ text, undo });
    });
  }, []);

  return (
    <RunContext value={run}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--frame-bottom)+var(--tray,0rem)+0.75rem)] z-30 flex flex-col items-center gap-2 px-4 md:bottom-[calc(var(--tray,0rem)+1.5rem)]">
        {notice && (
          <output className="as-typed pointer-events-auto flex max-w-md items-center gap-3 rounded-[1.75rem] bg-foreground py-1.5 pr-1.5 pl-4 text-sm font-medium text-background shadow-lg">
            {/* Shown whole: a longer notice wraps instead of being cut. */}
            <span className="min-w-0 py-1.5">{notice.text}</span>
            {notice.undo && (
              <button
                ref={undoButton}
                type="button"
                className="min-h-9 shrink-0 cursor-pointer rounded-full bg-background/15 px-3.5 font-semibold hover:bg-background/25"
                onClick={() => {
                  const { undo } = notice;
                  setNotice(null);
                  if (undo) run("Put back", undo);
                }}
              >
                Undo
              </button>
            )}
          </output>
        )}
      </div>
    </RunContext>
  );
}
