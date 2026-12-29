import type { Activity } from "@/lib/database.types";
import type { Base } from "./base";

/**
 * What the way from a plan to where they are staying is called: "Back to the
 * lodge". Off a flight or a train they have not been there yet: "To the
 * lodge".
 */
export function wayBackTitle(
  plan: Pick<Activity, "category">,
  to: Pick<Base, "kind" | "name">,
): string {
  if (to.kind === "home") return `Back ${to.name}`;
  return `${plan.category === "travel" ? "To" : "Back to"} ${to.name}`;
}
