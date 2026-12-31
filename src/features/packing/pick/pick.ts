import type { ReactNode } from "react";
import type { OwnerMark } from "../room/owners";

/** One thing to pick, or to leave. */
export type Pickable = {
  id: string;
  name: string;
  /** Its drawing, such as `Drawn`, a bag or a building. */
  picture: ReactNode;
  /** How many of it. One says nothing. */
  count?: number;
  /** A few words under it: why it isn't picked, or where it came from. */
  note?: string | null;
  /** Whose it is, where more than one person packs. */
  owner?: OwnerMark;
  /** On the list already, so there is nothing to pick. It is not counted. */
  isListed?: boolean;
};

/** What stands under one heading. */
export type PickGroup = {
  key: string;
  label: string;
  /** What a tap does here, where the line at the top doesn't say it. */
  line?: string;
  things: Pickable[];
  /** One row on a phone that slides sideways, instead of as many as it takes. */
  inRow?: boolean;
};

const canPick = ({ things }: Pick<PickGroup, "things">) =>
  things.filter(({ isListed }) => !isListed).map(({ id }) => id);

/** Picks a thing, or leaves it after all. */
export const turned = (picked: string[], id: string): string[] =>
  picked.includes(id) ? picked.filter((one) => one !== id) : [...picked, id];

/**
 * The word beside a heading: whichever changes most under it with one tap.
 * With one thing there, tapping that is as quick, and there is no word.
 */
export function wordFor(
  group: Pick<PickGroup, "things">,
  picked: string[],
): "All" | "None" | null {
  const ids = canPick(group);
  if (ids.length < 2) return null;
  const on = ids.filter((id) => picked.includes(id)).length;
  return on * 2 > ids.length ? "None" : "All";
}

/** After a tap on that word. What is picked under other headings stays. */
export function afterWord(
  group: Pick<PickGroup, "things">,
  picked: string[],
): string[] {
  const ids = canPick(group);
  const others = picked.filter((id) => !ids.includes(id));
  return wordFor(group, picked) === "None" ? others : [...others, ...ids];
}
