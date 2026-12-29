import { copyLabel } from "@/features/copies/copy-name";

/** A household this device has opened. Its key is what opens it. */
export type Known = {
  key: string;
  name: string;
  /** Opened by an invite to a trip, so it is somebody else's first. */
  invited: boolean;
};

const rank = ({ invited, name }: Known) =>
  invited ? 2 : copyLabel(name) ? 1 : 0;

/**
 * Their own, then a copy of it they opened, then the ones they were invited
 * to, the newest of each first.
 */
const sorted = (known: Known[]) =>
  [...known].sort((one, other) => rank(one) - rank(other));

/**
 * Puts the household just opened with the ones before it. Whether it is
 * theirs or somebody else's was settled the first time: opening the list of
 * a friend's trips later doesn't make them their own, and trying out their
 * own invite doesn't give theirs away.
 */
export function remember(
  known: Known[],
  { key, name, invited = false }: Omit<Known, "invited"> & Partial<Known>,
): Known[] {
  const before = known.find((each) => each.key === key);
  const others = known.filter((each) => each.key !== key);
  return sorted([
    { key, name, invited: before?.invited ?? invited },
    ...others,
  ]);
}

export const forget = (known: Known[], key: string): Known[] =>
  known.filter((each) => each.key !== key);

/** The household a new trip on this device goes into, if it has its own. */
export const ownOf = (known: Known[]): Known | undefined =>
  known.find(({ invited }) => !invited);

/**
 * Reads what this device kept, and shrugs at anything else. `last` is the
 * one household the app used to remember, before it remembered all of them.
 */
export function readKnown(text: string | null, last: string | null): Known[] {
  const known = parse(text);
  if (!last || known.some(({ key }) => key === last)) return known;
  return sorted([{ key: last, name: "", invited: false }, ...known]);
}

function parse(text: string | null): Known[] {
  if (!text) return [];
  try {
    const kept: unknown = JSON.parse(text);
    if (!Array.isArray(kept)) return [];
    return kept.flatMap((each) =>
      typeof each?.key === "string"
        ? {
            key: each.key,
            name: typeof each.name === "string" ? each.name : "",
            invited: each.invited === true,
          }
        : [],
    );
  } catch {
    return [];
  }
}
