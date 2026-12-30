"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useTransition,
} from "react";
import { toast } from "@/components/kit/toast";
import { saved } from "@/components/save-failed";
import { undone } from "@/components/undone";

/**
 * Does something straight away, then says so and offers to undo it. An action
 * that returns false changed nothing, so then nothing is said. The words can
 * wait for the action, when they depend on how it went.
 */
type Run = (
  text: string | (() => string),
  action: () => Promise<unknown>,
  undo?: () => Promise<unknown>,
) => void;

const RunContext = createContext<Run | null>(null);

/** For a control on the Plan page that acts at once and can be undone. */
export function usePlanRun(): Run {
  const run = useContext(RunContext);
  if (!run) throw new Error("Used outside PlanNotices");
  return run;
}

/**
 * Wraps the Plan page and gives its controls `usePlanRun`. What it says shows
 * in the app's one notice, which stays put when a plan moves from one day to
 * another.
 */
export function PlanNotices({ children }: { children: ReactNode }) {
  const [, startTransition] = useTransition();

  const run = useCallback<Run>((text, action, undo) => {
    /** Undo. Without signal it stays, or a deleted plan would be gone. */
    const takeBack = (undo: () => Promise<unknown>) =>
      startTransition(async () => {
        let changed = true;
        await undone(
          async () => {
            changed = (await undo()) !== false;
          },
          () => {
            if (changed) toast("Put back");
          },
        );
      });
    startTransition(async () => {
      let changed = true;
      const worked = await saved(async () => {
        changed = (await action()) !== false;
      });
      if (!worked || !changed) return;
      toast(typeof text === "string" ? text : text(), {
        action: undo && { label: "Undo", onClick: () => takeBack(undo) },
      });
    });
  }, []);

  return <RunContext value={run}>{children}</RunContext>;
}
