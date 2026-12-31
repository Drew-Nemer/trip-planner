import { isGone } from "@/lib/gone";
import { toast } from "./kit/toast-store";
import { savedOr, sayNotSaved } from "./save-failed";

/** Time to read it, and to walk back to where there is signal. */
const STAYS_MS = 60_000;

/**
 * Saves a change to something, and offers to bring it back, with the change,
 * when the other phone has deleted it meanwhile. It goes from the page then,
 * and what was typed in its panel would go with it.
 */
export const savedOrBack = (
  save: () => Promise<unknown>,
  bringBack: () => Promise<unknown>,
): Promise<boolean> =>
  savedOr(save, (why, error) =>
    isGone(error)
      ? offer("That was deleted on another device", bringBack)
      : sayNotSaved(why),
  );

const offer = (text: string, bringBack: () => Promise<unknown>): number =>
  toast(text, {
    tone: "problem",
    duration: STAYS_MS,
    action: {
      label: "Bring back",
      onClick: () => savedOr(bringBack, (why) => offer(why, bringBack)),
    },
  });
