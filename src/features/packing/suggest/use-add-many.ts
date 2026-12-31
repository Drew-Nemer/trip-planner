import { startTransition } from "react";
import { saved } from "@/components/save-failed";
import { removeItems } from "../actions";
import type { Typing } from "../room/use-typing";
import { usePacking } from "../selection";
import type { Suggestion } from "./suggest";

/** Adds several suggestions in one go, with one Undo for all of them. */
export function useAddMany({ put, who }: Pick<Typing, "put" | "who">) {
  const { spaceKey, say } = usePacking();
  return async (some: Suggestion[]): Promise<boolean> => {
    const lineOf = (shared: boolean) =>
      some
        .filter((one) => one.shared === shared)
        .map(({ typed }) => typed)
        .join(", ");
    let ids: string[] = [];
    const worked = await saved(async () => {
      const [own, shared] = [lineOf(false), lineOf(true)];
      ids = [
        ...(own ? await put(who || null, own) : []),
        ...(shared ? await put(null, shared) : []),
      ];
    });
    if (worked) {
      // Not before the page has them: an empty one says there is nothing yet.
      startTransition(() =>
        say(`Added ${ids.length} things`, () => removeItems(spaceKey, ids)),
      );
    }
    return worked;
  };
}
