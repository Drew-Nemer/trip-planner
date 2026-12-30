import { cancelBy } from "@/features/itinerary/cancel-by";
import type { Stamp } from "@/lib/clock";
import type { Activity } from "@/lib/database.types";
import type { RowWords } from "./when-row";

/**
 * What an opened plan says of its booking, or null when there is nothing booked
 * and nothing needed to get in: a number to call is no ticket. While it is
 * still to come, that is what someone at a door or a desk asks for.
 */
export function ticketWords(
  plan: Activity,
  over: boolean,
  now: Stamp | null,
): RowWords | null {
  const { entry, confirmation, status } = plan;
  const booked = status === "booked" || Boolean(confirmation);
  if (!entry && !booked) return null;
  // "Coach 5, seats 12A and 12B" is a coach, and which seats in it.
  const [first, ...rest] = (entry ?? "").split(/,\s+/);
  const seats = rest.join(", ");
  const cancel =
    !over && now && plan.cancel_day
      ? cancelBy(status, { day: plan.cancel_day, time: plan.cancel_time }, now)
      : null;
  const detail = [
    seats && seats[0].toUpperCase() + seats.slice(1),
    !over && confirmation,
    // What can still be decided goes before what is merely good to know.
    cancel?.text,
  ].filter(Boolean) as string[];
  return {
    title: first || "Booked",
    detail:
      detail.length > 0
        ? detail.join(", ").replace(/^./, (letter) => letter.toUpperCase())
        : null,
  };
}
