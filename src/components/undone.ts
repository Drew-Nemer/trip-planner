import { toast } from "./kit/toast-store";
import { savedOr } from "./save-failed";

/** Time to walk back to where there is signal. */
const STAYS_MS = 60_000;

/**
 * Takes something back, for the Undo in a notice. When that can't be saved,
 * the notice says why and still has its Undo: what was deleted would be gone
 * otherwise, for want of signal in that one moment. `then` runs once it is
 * back, on the first try or a later one.
 *
 *     toast("Look deleted", {
 *       action: { label: "Undo", onClick: () => undone(() => restore(look)) },
 *     });
 */
export async function undone(
  undo: () => Promise<unknown>,
  then?: () => void,
): Promise<boolean> {
  const isBack = await savedOr(undo, (why) =>
    toast(why, {
      tone: "problem",
      duration: STAYS_MS,
      action: { label: "Undo", onClick: () => undone(undo, then) },
    }),
  );
  if (isBack) then?.();
  return isBack;
}

/** For `then`, where nothing else on the screen says that it is back. */
export function sayPutBack() {
  toast("Put back");
}
