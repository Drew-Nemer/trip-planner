import { createHash } from "node:crypto";

/** The longest name a person can have, as the database checks it. */
const NAME_LENGTH = 40;

/**
 * The first name in a Google profile, or null when it gives none. Only ever
 * used to fill a name in: people can write what they like in a profile, so
 * nothing may be decided by it.
 */
export function firstName(profile: unknown): string | null {
  if (typeof profile !== "object" || profile === null) return null;
  const { given_name, full_name, name } = profile as Record<string, unknown>;
  const tidy = (value: unknown) =>
    typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
  const first =
    tidy(given_name) || (tidy(full_name) || tidy(name)).split(" ")[0];
  return first ? first.slice(0, NAME_LENGTH) : null;
}

/**
 * The id of the household made for someone at their first sign-in. It is
 * worked out from who they are, so two tabs signing in at once ask for the
 * same one and the database lets only the first through. A later `turn` is
 * for when that household exists but is no longer saved to the account.
 */
export function spaceIdFor(userId: string, turn: number): string {
  const hex = createHash("sha256")
    .update(`first household ${turn} of ${userId}`)
    .digest("hex");
  // Marked as a version 4 id, the kind every other row has.
  const variant = ((Number.parseInt(hex[16], 16) & 3) | 8).toString(16);
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `4${hex.slice(13, 16)}`,
    variant + hex.slice(17, 20),
    hex.slice(20, 32),
  ].join("-");
}
