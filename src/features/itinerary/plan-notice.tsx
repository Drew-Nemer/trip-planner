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
import { createPortal } from "react-dom";
import { useOnlyNotice } from "@/components/kit/toast";
import { saved, savedOr } from "@/components/save-failed";

type Notice = {
  text: string;
  undo?: () => Promise<unknown>;
  /** Undo was tried and couldn't be saved, so it is there for longer. */
  isLost?: boolean;
};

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

const NOTICE_MS = 7000;
/** Time to walk back to where there is signal. */
const LOST_MS = 60_000;

const RunContext = createContext<Run | null>(null);

/** For a control on the Plan page that acts at once and can be undone. */
export function usePlanRun(): Run {
  const run = useContext(RunContext);
  if (!run) throw new Error("Used outside PlanNotices");
  return run;
}

/** The panel on top of the page, if one is open. */
function openPanel(): Element | null {
  return [...document.querySelectorAll("dialog[open]")].at(-1) ?? null;
}

/** How far down a panel its buttons in the corner reach: the X, the dots. */
const CORNER = 66;

/**
 * Moves the notice under the buttons at the top of the panel, unless there is
 * room for it above the panel. A computer has its panel at the side.
 */
function clearCorner(strip: HTMLElement, panel: Element) {
  strip.style.top = "";
  if (window.matchMedia("(min-width: 64rem)").matches) return;
  const { top } = panel.getBoundingClientRect();
  if (strip.getBoundingClientRect().bottom <= top) return;
  strip.style.top = `${top + CORNER}px`;
}

/**
 * Wraps the Plan page and shows its "done, undo?" notice, the same strip the
 * packing page uses. It sits above the days, so it stays put when a plan
 * moves from one day to another.
 *
 * An open panel covers the page and mutes everything behind it. While there
 * is one the notice joins it, above the panel or right under the buttons in
 * its corner, and it goes back to the page when the panel closes.
 */
export function PlanNotices({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [panel, setPanel] = useState<Element | null>(null);
  const [, startTransition] = useTransition();
  const undoButton = useRef<HTMLButtonElement>(null);

  useOnlyNotice(notice, () => setNotice(null));
  useEffect(() => {
    if (!notice) return;
    const hide = setTimeout(
      () => setNotice(null),
      notice.isLost ? LOST_MS : NOTICE_MS,
    );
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

  useEffect(() => {
    if (!notice) return;
    const moved = () => setPanel(openPanel());
    moved();
    // Opening and closing a dialog is not heard on the page itself.
    document.addEventListener("close", moved, true);
    document.addEventListener("toggle", moved, true);
    return () => {
      document.removeEventListener("close", moved, true);
      document.removeEventListener("toggle", moved, true);
    };
  }, [notice]);

  const run = useCallback<Run>((text, action, undo) => {
    startTransition(async () => {
      let changed = true;
      const worked = await saved(async () => {
        changed = (await action()) !== false;
      });
      if (!worked || !changed) return;
      setNotice({ text: typeof text === "string" ? text : text(), undo });
    });
  }, []);

  /** Undo. Without signal it stays, or a deleted plan would be gone for good. */
  const takeBack = (undo: () => Promise<unknown>) =>
    startTransition(async () => {
      let changed = true;
      const isBack = await savedOr(
        async () => {
          changed = (await undo()) !== false;
        },
        (why) => setNotice({ text: why, undo, isLost: true }),
      );
      if (isBack && changed) setNotice({ text: "Put back" });
    });

  const strip = notice && (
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
            if (undo) takeBack(undo);
          }}
        >
          Undo
        </button>
      )}
    </output>
  );

  return (
    <RunContext value={run}>
      {children}
      {panel?.isConnected &&
        strip &&
        createPortal(
          <div
            popover="manual"
            ref={(node) => {
              // The panel can go in the same moment, and the strip with it.
              if (!node?.isConnected) return;
              if (!node.matches(":popover-open")) node.showPopover?.();
              const watch = new ResizeObserver(() => {
                // A plan that leaves the page takes its open panel along
                // without closing it. The notice and its Undo stay.
                if (panel.isConnected) clearCorner(node, panel);
                else setPanel(openPanel());
              });
              watch.observe(panel);
              return () => watch.disconnect();
            }}
            className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+0.75rem)] bottom-auto m-0 hidden w-full flex-col items-center border-0 bg-transparent px-4 open:flex"
          >
            {strip}
          </div>,
          panel,
        )}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--frame-bottom)+var(--tray,0rem)+0.75rem)] z-30 flex flex-col items-center gap-2 px-4 md:bottom-[calc(var(--tray,0rem)+1.5rem)]">
        {!panel?.isConnected && strip}
      </div>
    </RunContext>
  );
}
