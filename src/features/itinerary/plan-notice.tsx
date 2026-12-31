"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useTransition,
} from "react";
import { dismissToast, toast } from "@/components/kit/toast";
import { saved } from "@/components/save-failed";
import { undone } from "@/components/undone";

/**
 * Does something straight away, then says so and offers to undo it. An action
 * that returns false changed nothing, so then nothing is said. The words can
 * wait for the action, when they depend on how it went. `now` says them before
 * the answer is there, for what would be tapped again otherwise.
 */
type Run = (
  text: string | (() => string),
  action: () => Promise<unknown>,
  undo?: () => Promise<unknown>,
  options?: { now?: boolean },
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

  const run = useCallback<Run>((text, action, undo, { now = false } = {}) => {
    /** Undo. Without signal it stays, or a deleted plan would be gone. */
    const takeBack = (undo: () => Promise<unknown>) =>
      startTransition(async () => {
        let changed = true;
        await undone(
          async () => {
            const back = await undo();
            changed = back !== false;
            return back;
          },
          () => {
            if (changed) toast("Put back");
          },
        );
      });
    let isOver: Promise<unknown> = Promise.resolve();
    const say = () =>
      toast(typeof text === "string" ? text : text(), {
        action: undo && {
          label: "Undo",
          onClick: () =>
            takeBack(async () => {
              // There is nothing to take back before it is done.
              await isOver;
              return undo();
            }),
        },
      });
    // Not within the transition, which would hold it back until the answer.
    const said = now ? say() : null;
    startTransition(async () => {
      let changed = true;
      const saving = saved(async () => {
        changed = (await action()) !== false;
      });
      isOver = saving;
      if ((await saving) && changed) {
        if (said === null) say();
      } else if (said !== null) dismissToast(said);
    });
  }, []);

  return <RunContext value={run}>{children}</RunContext>;
}
