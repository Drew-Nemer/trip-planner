"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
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
