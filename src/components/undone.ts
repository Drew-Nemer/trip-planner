import { staysIn } from "@/lib/stays";
import { toast } from "./kit/toast-store";
import { saved, savedOr } from "./save-failed";

/** Time to walk back to where there is signal. */
const STAYS_MS = 60_000;

/**
 * Takes something back, for an Undo that isn't in a notice, and says what
 * stayed as it was because somebody changed it since.
 */
export async function tookBack(undo: () => Promise<unknown>): Promise<boolean> {
  let stays: string | null = null;
  const isBack = await saved(async () => {
    stays = staysIn(await undo());
  });
  if (stays) toast(stays);
  return isBack;
}

/**
 * Takes something back, for the Undo in a notice. When that can't be saved,
 * the notice says why and still has its Undo: what was deleted would be gone
 * otherwise, for want of signal in that one moment. `then` runs once it is
 * back, on the first try or a later one. When something had been changed since
 * and stays as it is, that is said instead: see `putBackPlans`.
 *
 *     toast("Look deleted", {
 *       action: { label: "Undo", onClick: () => undone(() => restore(look)) },
 *     });
 */
export async function undone(
  undo: () => Promise<unknown>,
  then?: () => void,
): Promise<boolean> {
  let stays: string | null = null;
  const isBack = await savedOr(
    async () => {
      stays = staysIn(await undo());
    },
    (why) =>
      toast(why, {
        tone: "problem",
        duration: STAYS_MS,
        action: { label: "Undo", onClick: () => undone(undo, then) },
      }),
  );
  if (stays) toast(stays);
  else if (isBack) then?.();
  return isBack;
}

/** For `then`, where nothing else on the screen says that it is back. */
export function sayPutBack() {
  toast("Put back");
}
