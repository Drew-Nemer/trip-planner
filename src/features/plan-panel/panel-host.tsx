"use client";

import {
  type CSSProperties,
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import { useBackCloses } from "@/components/use-back-closes";
import { useGoOn } from "@/components/use-kept";
import { hasClosed, useModal } from "@/components/use-modal";
import { type LeavePlan, OpenedPlan } from "./opened-plan";
import type { OpenablePlan, PanelView, TripFacts } from "./types";
import { whereTyped } from "./use-plan-edits";

type Open = (planId: string, view?: PanelView, night?: string) => void;

const OpenContext = createContext<Open | null>(null);
const LooksContext = createContext<Pick<TripFacts, "looks" | "people">>({
  looks: [],
  people: [],
});

/** Every outfit of the trip with its pieces, and who the people are. */
export const useLooks = () => useContext(LooksContext);

/** What the page's plans need, and the opened one just as much. */
function Around({
  open,
  wardrobe,
  children,
}: {
  open: Open;
  wardrobe: Pick<TripFacts, "looks" | "people">;
  children: ReactNode;
}) {
  return (
    <OpenContext value={open}>
      <LooksContext value={wardrobe}>{children}</LooksContext>
    </OpenContext>
  );
}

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
  night,
  label,
  className,
  style,
  children,
}: {
  id: string;
  /** For a stay: the night it stands for, which has its own way there. */
  night?: string;
  /** Goes straight to one part of it, such as its form. */
  view?: PanelView;
  /** The accessible name, when the contents do not say it. */
  label?: string;
  className?: string;
  style?: CSSProperties;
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
      style={style}
      onClick={() => open(id, view, night)}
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
  const [opened, setOpened] = useState<{
    id: string;
    view: PanelView;
    night: string | null;
  } | null>(null);
  const open = useCallback<Open>(
    (id, view = "plan", night) => setOpened({ id, view, night: night ?? null }),
    [],
  );
  // A plan someone else has just deleted closes with it.
  const plan =
    opened && plans.find(({ activity }) => activity.id === opened.id);
  const dialog = useModal(Boolean(plan));
  useGoOn("plan-", (part) => {
    const { planId, view } = whereTyped(part);
    if (!plans.some(({ activity }) => activity.id === planId)) return null;
    return () => open(planId, view);
  });

  const activities = useMemo(
    () => plans.map(({ activity }) => activity),
    [plans],
  );

  // What was typed is kept before the panel goes, however it is closed. When
  // it can't be, the panel stays, with the words still in it.
  const leaving = useRef<LeavePlan>(null);
  const leave = useCallback(
    async () => (await leaving.current?.()) ?? true,
    [],
  );
  const close = useCallback(async () => {
    const may = await leave();
    if (may) dialog.current?.close();
    return may;
  }, [leave, dialog]);
  const closed = useBackCloses(Boolean(plan), close);

  const { looks, people } = trip;
  const wardrobe = useMemo(() => ({ looks, people }), [looks, people]);

  return (
    <Around open={open} wardrobe={wardrobe}>
      {children}
      {opened && plan && (
        // biome-ignore lint/a11y/useKeyWithClickEvents: the click only closes on the backdrop; Escape closes a dialog natively
        <dialog
          ref={dialog}
          aria-labelledby="opened-plan"
          className="plan-panel"
          data-beside-list
          onCancel={(event) => {
            // Escape, or Back on Android.
            if (event.target !== event.currentTarget) return;
            event.preventDefault();
            close();
          }}
          onClose={(event) => {
            if (!hasClosed(event)) return;
            closed();
            setOpened(null);
          }}
          onClick={async (event) => {
            // A click on the dialog element itself is a click on the backdrop.
            if (event.target !== dialog.current) return;
            const other = planUnder(event.clientX, event.clientY);
            if (!other) close();
            else if (await leave()) open(other);
          }}
        >
          <OpenedPlan
            key={opened.id}
            plan={plan}
            activities={activities}
            trip={trip}
            startsOn={opened.view}
            night={opened.night}
            leaving={leaving}
            onClose={close}
          />
        </dialog>
      )}
    </Around>
  );
}
