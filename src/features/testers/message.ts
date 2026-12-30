import "server-only";
import { z } from "zod";
import { PANEL_WORDS, SCREENS, THINGS } from "./names";
import { AT_ONCE, DID } from "./steps";

/**
 * A word from the list. Any other becomes "another …", so nothing that was
 * on a screen or typed can be kept, whatever a phone sends.
 */
const word = (words: string[], another: string) =>
  z.enum(words as [string, ...string[]]).catch(another);

export const stepsMessage = z.object({
  steps: z
    .array(
      z.object({
        visit: z.uuid(),
        n: z.int().min(1).max(100_000),
        day: z.iso.date(),
        at: z.int().min(0).max(2_000_000_000),
        wide: z.boolean(),
        did: z.enum(DID),
        screen: word(SCREENS, "another page"),
        panel: word(PANEL_WORDS, "another panel").optional(),
        what: word(THINGS, "another button").optional(),
      }),
    )
    .min(1)
    .max(AT_ONCE),
});
