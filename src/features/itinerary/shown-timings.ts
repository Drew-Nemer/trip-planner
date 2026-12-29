import "server-only";
import { cache } from "react";
import type { PlanTiming } from "@/features/travel/timing";
import { getTripChecks, getTripTimes } from "./check-queries";
import { asLetOff } from "./let-off";

/** When to get ready and leave for each plan, as its row and its panel say it. */
export const getShownTimings = cache(
  async (
    spaceKey: string,
    tripId: string,
  ): Promise<Map<string, PlanTiming>> => {
    const [{ activities, known, goers }, { findings }] = await Promise.all([
      getTripTimes(spaceKey, tripId),
      getTripChecks(spaceKey, tripId),
    ]);
    return asLetOff(activities, known.timings, findings, goers);
  },
);
