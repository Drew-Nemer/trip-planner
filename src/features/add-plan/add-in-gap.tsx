"use client";

import {
  type ComponentProps,
  type ReactNode,
  useCallback,
  useMemo,
  useState,
} from "react";
import { Sheet } from "@/components/sheet";
import { AddPlanPanel } from "@/features/itinerary/add-plan-panel";
import { type Adding, AddingContext } from "./adding";

const PANEL_ID = "add-in-a-gap";

/** Lets the plus in a day's open sky add a plan on that day. */
export function AddInGap({
  adding,
  children,
}: {
  adding: Omit<ComponentProps<typeof AddPlanPanel>, "openOn">;
  children: ReactNode;
}) {
  const [day, setDay] = useState(adding.days[0]);
  const start = useCallback<Adding["start"]>((gap) => {
    if (gap) setDay(gap.day);
    document.getElementById(PANEL_ID)?.click();
  }, []);
  const value = useMemo(() => ({ draft: null, start }), [start]);
  return (
    <AddingContext value={value}>
      {children}
      <Sheet
        title="Add a plan"
        triggerId={PANEL_ID}
        triggerLabel="Add a plan"
        triggerClassName="hidden"
        trigger={null}
      >
        <AddPlanPanel {...adding} openOn={day} />
      </Sheet>
    </AddingContext>
  );
}
