/** "Make the jeans black", said or typed where a new piece would be. */
import { findThings } from "@/features/packing/typing";
import type { PackingItem } from "@/lib/database.types";
import { type Restyled, styledAs } from "./croquis/restyle";
import { slotFor } from "./garments";

const ASKS =
  /^(?:(?:please|okay|ok|now|and|also|(?:can|could) (?:you|we)|let['’]?s|i want to)\s+)*(?:make|turn|change)\s+((?:the|my|her|his|this|that|these|those)\s+.+|(?:it|them)\s+.+?)[\s.!?]*$/i;
const IT = /^(?:it|them|this|that|these|those)(?: one)?$/i;
/** Before the words for how it looks: "to black", "look red", "a bit longer". */
const LEAD = /^(?:(?:to|into|look|be|in|an?|all)\s+)+/i;

type Meant = { id: string } & Restyled;

/**
 * The piece that was meant and how it looks from now on, or why that can't be
 * done. Null when the words ask for no such thing and name a new piece.
 * `worn` is looked through before the rest of the closet, and `it` is the
 * piece she tapped, or the only one she wears.
 */
export function restyleSaid(
  text: string,
  {
    worn,
    closet,
    it,
  }: Record<"worn" | "closet", PackingItem[]> & {
    it?: PackingItem;
  },
): Meant | { why: string } | null {
  const [, asked] = text.trim().match(ASKS) ?? [];
  if (!asked) return null;
  const words = asked.split(/\s+/);
  let called: PackingItem | undefined;
  // "The black dress red velvet": as much of it as is a piece's name.
  for (let many = words.length - 1; many > 0; many--) {
    const what = words.slice(0, many).join(" ");
    const as = words.slice(many).join(" ").replace(LEAD, "");
    const pieces = IT.test(what)
      ? it
        ? [it]
        : []
      : [worn, closet]
          .map((some) => findThings(some, what.replace(/^\w+\s+/, "")))
          .find((some) => some.length > 0);
    for (const piece of pieces ?? []) {
      const next = styledAs({ ...piece, slot: slotFor(piece) }, as);
      if (next) return { id: piece.id, ...next };
      called ??= piece;
    }
  }
  return {
    why: called
      ? `${called.name} can’t be drawn like that, or is already.`
      : `Nothing in the closet is called that: “${asked}”.`,
  };
}
