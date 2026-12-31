import { startTransition } from "react";
import { removeItems } from "../actions";
import type { Typing } from "../room/use-typing";
import { usePacking } from "../selection";
import type { Suggestion } from "./suggest";

/**
 * Adds several suggestions in one go, with one Undo for all of them. They are
 * on the page at once and saved behind it; the answer says whether that worked.
 */
export function useAddMany({ addLines }: Pick<Typing, "addLines">) {
  const { spaceKey, say } = usePacking();
  const lineOf = (some: Suggestion[], shared: boolean) => ({
    text: some
      .filter((one) => one.shared === shared)
      .map(({ typed }) => typed)
      .join(", "),
    shared,
  });
  return (some: Suggestion[]) =>
    new Promise<boolean>((answer) =>
      startTransition(async () => {
        const ids = await addLines([lineOf(some, false), lineOf(some, true)]);
        answer(ids !== null);
        if (!ids) return;
        startTransition(() =>
          say(`Added ${ids.length} things`, () => removeItems(spaceKey, ids)),
        );
      }),
    );
}
