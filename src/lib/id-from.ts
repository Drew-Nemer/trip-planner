import { createHash } from "node:crypto";

/**
 * The same words always give the same id. So what is worked out twice, by two
 * tabs or by a save that is sent again, asks for the same row, and the
 * database lets only the first through.
 */
export function idFrom(words: string): string {
  const hex = createHash("sha256").update(words).digest("hex");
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
