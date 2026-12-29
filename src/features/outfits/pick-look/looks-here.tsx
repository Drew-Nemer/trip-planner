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
import type { TripFacts } from "@/features/plan-panel/types";
import { type Asked, PickLook, type PlanToDress } from "./pick-look";

type Wardrobe = Pick<TripFacts, "looks" | "people">;

const LooksContext = createContext<Wardrobe>({ looks: [], people: [] });
const PickContext = createContext<((asked: Asked) => void) | null>(null);

/** Every outfit of the trip with its pieces, and who the people are. */
export const useLooks = () => useContext(LooksContext);

/** Opens "Pick a look" for a plan. Null on a page that has no looks to pick. */
export const usePickLook = () => useContext(PickContext);

/**
 * Keeps the keyboard's place after a look was picked. What opened the panel is
 * gone by then, because the look itself stands there, so that gets the focus.
 */
function useKeepPlace(planId: string | undefined) {
  const last = useRef<string>(undefined);
  // A finger or a mouse has no place to keep.
  useEffect(() => {
    const forget = () => {
      last.current = undefined;
    };
    document.addEventListener("pointerdown", forget, true);
    return () => document.removeEventListener("pointerdown", forget, true);
  }, []);
  // After every change: the page with the new look on it comes in later.
  useEffect(() => {
    if (planId) {
      last.current = planId;
      return;
    }
    if (!last.current) return;
    const at = document.activeElement;
    if (at && at !== document.body) {
      // Back where it was, for now. Somewhere else, and this is done.
      if (at.getAttribute("data-look-for") !== last.current) {
        last.current = undefined;
      }
      return;
    }
    [...document.querySelectorAll<HTMLElement>("[data-look-for]")]
      .find(
        (look) => look.dataset.lookFor === last.current && look.offsetParent,
      )
      ?.focus({ preventScroll: true });
  });
}

/**
 * Around a page, so that anything on it can draw the trip's looks and pick
 * one for a plan. There is one panel for the whole page, outside whatever was
 * tapped, so a tap in it is never also a tap or a drag on a plan.
 */
export function LooksHere({
  looks,
  people,
  plans,
  children,
}: Wardrobe & {
  /** The trip's plans: when and where each is. */
  plans: PlanToDress[];
  children: ReactNode;
}) {
  const [asked, setAsked] = useState<Asked | null>(null);
  const wardrobe = useMemo(() => ({ looks, people }), [looks, people]);
  const close = useCallback(() => setAsked(null), []);
  useKeepPlace(asked?.planId);
  const plan = asked && plans.find(({ id }) => id === asked.planId);
  return (
    <LooksContext value={wardrobe}>
      <PickContext value={setAsked}>
        {children}
        {plan && (
          <PickLook
            key={plan.id}
            {...asked}
            plan={plan}
            looks={looks}
            people={people}
            onClose={close}
          />
        )}
      </PickContext>
    </LooksContext>
  );
}
