import { outbox } from "@/features/offline/outbox";
import type { PackingItem } from "@/lib/database.types";

/** What a thing was called on this phone. */
export type NewName = {
  itemId: string;
  name: string;
  /**
   * The names it may have for this to count. Under any other one, someone
   * named it since, and it keeps that.
   */
  from: string[];
};

const isText = (value: unknown) => typeof value === "string";

/** What the phone kept may be from another release. */
export function isNewName(value: unknown): value is NewName {
  const named = value as Partial<NewName> | null;
  return (
    isText(named?.itemId) &&
    isText(named?.name) &&
    Array.isArray(named?.from) &&
    named.from.every(isText)
  );
}

/** The names typed for things on this phone, sent on when there is signal. */
export const keptNames = outbox({
  name: "names",
  path: "names",
  isValue: isNewName,
});

/** Calls a thing something else. It shows at once and is sent behind it. */
export function keepName(
  spaceKey: string,
  item: Pick<PackingItem, "id" | "name">,
  typed: string,
) {
  const name = typed.trim();
  // It always has a name: none typed leaves it as it was.
  if (!name || name === item.name) return;
  const last = keptNames.of(spaceKey)[item.id];
  // The app may not have heard of the last one yet, or of the one before.
  const known = last && !last.saved ? last.value.from : [];
  const from = [...new Set([...known, item.name])];
  keptNames.put(spaceKey, { [item.id]: { itemId: item.id, name, from } });
}
