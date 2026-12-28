import type { BAGS } from "@/components/kit/day";
import type { Bag } from "@/lib/database.types";
import type { BagKind } from "../bags";

/** Which of the drawn bags a kind of bag stands as. */
const STANDS_AS: Partial<Record<BagKind, keyof typeof BAGS>> = {
  backpack: "tote",
  duffel: "tote",
  tote: "tote",
  toiletry: "tote",
  handbag: "purse",
};

export function standsAs(bag: Pick<Bag, "kind">): keyof typeof BAGS {
  return STANDS_AS[bag.kind as BagKind] ?? "suitcase";
}
