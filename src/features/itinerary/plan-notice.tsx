"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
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

  useEffect(() => {
    if (!notice) return;
    const hide = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(hide);
  }, [notice]);

  const run = useCallback<Run>((text, action, undo) => {
    startTransition(async () => {
      if (await saved(action)) setNotice({ text, undo });
    });
  }, []);

  return (
    <RunContext value={run}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-30 flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:pl-[6.5rem] lg:pl-72">
        {notice && (
          <output className="as-typed pointer-events-auto flex max-w-md items-center gap-3 rounded-full bg-foreground py-1.5 pr-1.5 pl-4 text-sm font-medium text-background shadow-lg">
            <span className="min-w-0 truncate py-1.5">{notice.text}</span>
            {notice.undo && (
              <button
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
