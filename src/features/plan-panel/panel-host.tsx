"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { OpenedPlan } from "./opened-plan";
import type { OpenablePlan, PanelView, TripFacts } from "./types";

type Open = (planId: string, view?: PanelView) => void;

const OpenContext = createContext<Open | null>(null);
const LooksContext = createContext<Pick<TripFacts, "looks" | "people">>({
  looks: [],
  people: [],
});

/** Every outfit of the trip with its pieces, and who the people are. */
export const useLooks = () => useContext(LooksContext);

/** For opening a plan from code, where the thing tapped does more than that. */
export function useOpenPlan(): Open {
  const open = useContext(OpenContext);
  if (!open) throw new Error("Plans are opened outside PlanPanels");
  return open;
}

/** Opens a plan in the page's panel when it is tapped. */
export function OpenPlan({
  id,
  view,
  label,
  className,
  children,
}: {
  id: string;
  /** Goes straight to one part of it, such as its form. */
  view?: PanelView;
  /** The accessible name, when the contents do not say it. */
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  const open = useOpenPlan();
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-label={label}
      data-open-plan={id}
      className={className}
      onClick={() => open(id, view)}
    >
      {children}
    </button>
  );
}

/**
 * On a computer the panel leaves the plans in view, so tapping another one
 * goes straight to it. Behind an open dialog nothing can be hit, so it is
 * found by where it is.
 */
function planUnder(x: number, y: number): string | null {
  if (!window.matchMedia("(min-width: 64rem)").matches) return null;
  const under = [
    ...document.querySelectorAll<HTMLElement>("[data-open-plan]"),
  ].findLast((element) => {
    const box = element.getBoundingClientRect();
    return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
  });
  return under?.dataset.openPlan ?? null;
}

/** Holds the page's one plan panel. See `PlanPanels`, which fills it. */
export function PanelHost({
  plans,
  children,
  ...trip
}: TripFacts & { plans: OpenablePlan[]; children: ReactNode }) {
  const [opened, setOpened] = useState<{ id: string; view: PanelView } | null>(
    null,
  );
  const open = useCallback<Open>(
    (id, view = "plan") => setOpened({ id, view }),
    [],
  );
  const dialog = useRef<HTMLDialogElement>(null);
  // A plan someone else has just deleted closes with it.
  const plan =
    opened && plans.find(({ activity }) => activity.id === opened.id);
  const showing = Boolean(plan);

  useEffect(() => {
    if (showing) dialog.current?.showModal();
  }, [showing]);

  const { looks, people } = trip;
  const wardrobe = useMemo(() => ({ looks, people }), [looks, people]);

  return (
    <OpenContext value={open}>
      <LooksContext value={wardrobe}>{children}</LooksContext>
      {opened && plan && (
        // biome-ignore lint/a11y/useKeyWithClickEvents: the click only closes on the backdrop; Escape closes a dialog natively
        <dialog
          ref={dialog}
          aria-labelledby="opened-plan"
          className="plan-panel"
          onClose={(event) => {
            // The closing of something inside it, such as a menu, is not its own.
            if (event.target === dialog.current) setOpened(null);
          }}
          onClick={(event) => {
            // A click on the dialog element itself is a click on the backdrop.
            if (event.target !== dialog.current) return;
            const other = planUnder(event.clientX, event.clientY);
            if (other) open(other);
            else dialog.current.close();
          }}
        >
          <OpenedPlan
            key={opened.id}
            plan={plan}
            trip={trip}
            startsOn={opened.view}
            onClose={() => dialog.current?.close()}
          />
        </dialog>
      )}
    </OpenContext>
  );
}
