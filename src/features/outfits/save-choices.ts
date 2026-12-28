import "server-only";
import { type db, unwrap, unwrapRow } from "@/lib/db";
import type { Choices } from "./choices";

type Client = ReturnType<typeof db>;

export async function readChoices(
  client: Client,
  outfitId: string,
): Promise<Choices> {
  const [outfit, pieces] = await Promise.all([
    client
      .from("outfits")
      .select("choice_count, chosen_choice")
      .eq("id", outfitId)
      .single()
      .then(unwrapRow),
    client
      .from("outfit_items")
      .select("packing_item_id, choices")
      .eq("outfit_id", outfitId)
      .then(unwrap),
  ]);
  return {
    count: outfit.choice_count,
    chosen: outfit.chosen_choice,
    pieces,
  };
}

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * Works out a change to what an outfit's choices wear and saves it in one
 * step. When someone else added or removed a choice in between, the change is
 * worked out again from what is there now. Returns how it was before, which
 * is what Undo hands back.
 */
export async function changeChoices(
  client: Client,
  outfitId: string,
  change: (now: Choices) => Choices,
): Promise<Choices> {
  for (let tries = 0; tries < 3; tries++) {
    const before = await readChoices(client, outfitId);
    const after = change(before);
    const was = new Map(
      before.pieces.map((piece) => [piece.packing_item_id, piece.choices]),
    );
    const stays = new Set(after.pieces.map((piece) => piece.packing_item_id));
    const saved = unwrap(
      await client.rpc("save_outfit_choices", {
        for_outfit: outfitId,
        count_before: before.count,
        new_count: after.count,
        new_chosen: after.chosen,
        // Only what changed, so a piece someone else adds meanwhile is kept.
        pieces: after.pieces.filter(
          ({ packing_item_id, choices }) =>
            !was.has(packing_item_id) ||
            !same(was.get(packing_item_id), choices),
        ),
        gone: [...was.keys()].filter((itemId) => !stays.has(itemId)),
      }),
    );
    if (saved) return before;
  }
  throw new Error("The outfit kept changing while it was being saved");
}
