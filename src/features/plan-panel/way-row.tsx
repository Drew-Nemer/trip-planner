import { Route } from "lucide-react";
import { modeOf, TRAVEL_MODES } from "@/features/travel/modes";
import { formatDrive } from "@/features/travel/timing";
import type { Activity } from "@/lib/database.types";
import { formatTime } from "@/lib/dates";
import { EditRow } from "./parts";

/**
 * Whether anybody typed how to get there. What the app has worked out by
 * itself is under the times and the place.
 */
export const knowsTheWay = (plan: Activity) =>
  plan.travel_minutes !== null ||
  plan.spare_minutes !== null ||
  plan.leave_at !== null ||
  (plan.travel_mode !== null && plan.category !== "travel");

/** What was typed about getting there. */
export function WayRow({
  plan,
  onOpen,
}: {
  plan: Activity;
  onOpen: () => void;
}) {
  const goes = plan.category === "travel";
  const mode = goes ? modeOf(plan) : plan.travel_mode;
  const way = mode && TRAVEL_MODES[mode];
  return (
    <EditRow
      icon={way?.icon ?? Route}
      title={
        plan.leave_at
          ? `Leave ${formatTime(plan.leave_at)}`
          : (way?.label ?? "Getting there")
      }
      detail={
        plan.travel_minutes === null ? null : formatDrive(plan.travel_minutes)
      }
      onOpen={onOpen}
    />
  );
}
