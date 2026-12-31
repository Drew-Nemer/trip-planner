"use client";

import {
  type CSSProperties,
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useOptimistic,
  useRef,
  useState,
} from "react";
import {
  dismissToast,
  TOAST_WITH_ACTION_MS,
  toast,
} from "@/components/kit/toast-store";
import { useBackCloses } from "@/components/use-back-closes";
import { useGoOn } from "@/components/use-kept";
import { useKeysFirst } from "@/components/use-keys-first";
import { hasClosed, isPulledDown, useModal } from "@/components/use-modal";
import { OpenerContext } from "@/features/add-plan/adding";
import { useFieldInSight } from "@/features/add-plan/field-in-sight";
import { useAboveKeyboard } from "@/features/add-plan/use-keyboard";
import { areaUnder } from "@/features/navigation/area-under";
import { LooksHere } from "@/features/outfits/pick-look/looks-here";
import { pageLeft, planToReopen } from "./come-back";
import { type LeavePlan, OpenedPlan } from "./opened-plan";
import type { OpenablePlan, PanelView, TripFacts } from "./types";
import { whereTyped } from "./use-plan-edits";

type Open = (planId: string, view?: PanelView, night?: string) => void;

const OpenContext = createContext<Open | null>(null);
const IsOpenContext = createContext(false);

/** Whether the page's panel is open now, for what has to follow its closing. */
export const usePlanIsOpen = () => useContext(IsOpenContext);

/** For opening a plan from code, where the thing tapped does more than that. */
export function useOpenPlan(): Open {
  const open = useContext(OpenContext);
  if (!open) throw new Error("Plans are opened outside PlanPanels");
  return open;
}

/**
 * Opens a plan in the page's panel when it is tapped. Whatever stands for a
 * plan on a page does this and nothing else, also whoever is drawn beside it
 * in what they wear: what is worn is changed inside, behind "Outfit".
 */
export function OpenPlan({
  id,
  view,
  night,
  label,
  isExtra = false,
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
  /** More of a plan that has its button already, so it is only for a finger. */
  isExtra?: boolean;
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
      aria-hidden={isExtra || undefined}
      tabIndex={isExtra ? -1 : undefined}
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

/** How far beside a plan a finger still means it. */
const MISSED_BY = 14;

/**
 * The plan a finger missed by a little, where a tap on the ground around it
 * does something else, such as adding a plan at that hour. A mouse is exact.
 */
export function planNear(event: MouseEvent): string | null {
  const { clientX: x, clientY: y } = event;
  if ((event as PointerEvent).pointerType !== "touch") return null;
  let near: { id: string; by: number } | null = null;
  for (const element of document.querySelectorAll<HTMLElement>(
    "[data-open-plan]",
  )) {
    const box = element.getBoundingClientRect();
    if (box.width === 0) continue;
    const by = Math.hypot(
      Math.max(box.left - x, 0, x - box.right),
      Math.max(box.top - y, 0, y - box.bottom),
    );
    const id = element.dataset.openPlan;
    if (id && by <= (near?.by ?? MISSED_BY)) near = { id, by };
  }
  return near?.id ?? null;
}

/**
 * Takes a plan off every view at once, while the server still deletes it: left
 * in sight for two seconds more it would be deleted again. With it goes the
 * row it has to itself, with its hour.
 */
const unseen = (id: string) => {
  const plan = `[data-open-plan="${id}"]`;
  // The path shows and hides its things by itself, hence the last word.
  const alone = `:has(${plan}):not(:has([data-open-plan]:not(${plan})))`;
  return `:is(${plan}, [data-row]${alone}, [data-plan]${alone}) { visibility: hidden !important }`;
};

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
    /** Opened again at another part of it, it starts there. */
    time: number;
  } | null>(null);
  const times = useRef(0);
  const [removing, remove] = useOptimistic(
    [] as string[],
    (now, id: string) => [...now, id],
  );
  const beingRemoved = useRef(removing);
  useEffect(() => {
    beingRemoved.current = removing;
  }, [removing]);
  const open = useCallback<Open>((id, view = "plan", night) => {
    // Whoever stood at it is still there for a moment.
    if (beingRemoved.current.includes(id)) return;
    times.current += 1;
    setOpened({ id, view, night: night ?? null, time: times.current });
  }, []);
  // The add panel is outside, for every page, and opens plans here as well.
  const opensWith = useContext(OpenerContext);
  useEffect(() => opensWith(open), [opensWith, open]);
  // Back from the outfit of a plan lands on that plan again.
  useEffect(() => {
    const id = planToReopen();
    if (id) open(id);
    return pageLeft;
  }, [open]);
  // A plan someone else has just deleted closes with it.
  const plan =
    opened && plans.find(({ activity }) => activity.id === opened.id);
  const dialog = useModal(Boolean(plan));
  useAboveKeyboard(dialog, Boolean(plan));
  useFieldInSight(dialog, Boolean(plan));
  const keys = useKeysFirst();
  useGoOn("plan-", (part) => {
    const { planId, view } = whereTyped(part);
    if (!plans.some(({ activity }) => activity.id === planId)) return null;
    return () => open(planId, view);
  });

  const activities = useMemo(
    () => plans.map(({ activity }) => activity),
    [plans],
  );

  // What was typed is saved however the panel is closed. Nothing holds it open:
  // what can't be saved is kept on this phone, and a notice leads back to it.
  const leaving = useRef<LeavePlan>(null);
  const closing = useRef<Promise<void>>(null);
  const close = useCallback(() => {
    closing.current ??= (async () => {
      await leaving.current?.leave();
      closing.current = null;
      dialog.current?.close();
    })();
    return closing.current;
  }, [dialog]);
  /** That notice, or null once the plans are no longer on the screen. */
  const notice = useRef<number | null>(0);
  useEffect(() => {
    notice.current = 0;
    return () => {
      if (notice.current) dismissToast(notice.current);
      notice.current = null;
    };
  }, []);
  // The phone's Back goes one step back in it, like Done, and only from its
  // front does it close.
  const goBack = useCallback(async () => {
    if (leaving.current) return leaving.current.back();
    await close();
    return true;
  }, [close]);
  const closed = useBackCloses(Boolean(plan), goBack);
  /** The area tapped in the trip's menu, which opens once this has closed. */
  const goingTo = useRef<HTMLElement>(null);

  return (
    <OpenContext value={open}>
      <LooksHere looks={trip.looks} people={trip.people} plans={activities}>
        <IsOpenContext value={Boolean(plan)}>{children}</IsOpenContext>
        {removing.length > 0 && (
          <style>{removing.map(unseen).join("\n")}</style>
        )}
        {opened && plan && (
          // biome-ignore lint/a11y/useKeyWithClickEvents: the click only closes on the backdrop; Escape closes a dialog natively
          <dialog
            ref={dialog}
            aria-labelledby="opened-plan"
            className="plan-panel"
            data-beside-list
            onCancel={(event) => {
              // Escape, or the phone's Back.
              if (event.target !== event.currentTarget) return;
              event.preventDefault();
              void (isPulledDown(event) ? close() : goBack());
            }}
            onClose={(event) => {
              if (!hasClosed(event)) return;
              const area = goingTo.current;
              goingTo.current = null;
              closed(area ? () => area.click() : undefined);
              setOpened(null);
            }}
            onPointerDownCapture={keys.look}
            onClick={async (event) => {
              // A click on the dialog element itself is a click on the backdrop.
              if (event.target !== dialog.current || keys.wereUp()) return;
              const other = planUnder(event.clientX, event.clientY);
              if (other) {
                await leaving.current?.leave();
                open(other);
                return;
              }
              goingTo.current = areaUnder(event);
              void close();
            }}
          >
            <OpenedPlan
              key={`${opened.id} ${opened.time}`}
              plan={plan}
              activities={activities}
              trip={trip}
              startsOn={opened.view}
              night={opened.night}
              leaving={leaving}
              onLost={(view, why) => {
                if (notice.current === null) return;
                notice.current = toast(why ?? "Not saved yet, but kept", {
                  tone: "problem",
                  duration: TOAST_WITH_ACTION_MS,
                  action: {
                    label: "Go on",
                    onClick: async () => {
                      await leaving.current?.leave();
                      open(opened.id, view);
                    },
                  },
                });
              }}
              onRemove={() => remove(opened.id)}
              onClose={close}
            />
          </dialog>
        )}
      </LooksHere>
    </OpenContext>
  );
}
