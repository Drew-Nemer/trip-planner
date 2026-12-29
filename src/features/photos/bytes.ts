import type { PlanPhoto } from "@/lib/database.types";

/** The most a photo may weigh. The table refuses anything over 307,200. */
export const MOST_BYTES = 300_000;

const reader =
  (bytes: Uint8Array) =>
  (at: number, ...expected: number[]) =>
    expected.every((byte, index) => bytes[at + index] === byte);

/**
 * What kind of picture the bytes are, read from how they begin. What a
 * browser or an email calls a file is never trusted. Null for anything that
 * is not one of the three kinds that are kept.
 */
export function pictureType(bytes: Uint8Array): PlanPhoto["type"] | null {
  const starts = reader(bytes);
  if (starts(0, 0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) {
    return "image/png";
  }
  // "RIFF", four bytes of length, "WEBP".
  if (starts(0, 0x52, 0x49, 0x46, 0x46) && starts(8, 0x57, 0x45, 0x42, 0x50)) {
    return "image/webp";
  }
  return null;
}

/**
 * True for a picture a browser can open and turn into one that is kept: the
 * three kinds above, and a GIF or an AVIF, which many sites use. A drawing
 * made of text (SVG) is not one, because it can carry a program.
 */
export function opensAsPicture(bytes: Uint8Array): boolean {
  const starts = reader(bytes);
  return (
    pictureType(bytes) !== null ||
    // "GIF8", then "ftypavif" or "ftypavis" after four bytes of length.
    starts(0, 0x47, 0x49, 0x46, 0x38) ||
    (starts(4, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69) &&
      (bytes[11] === 0x66 || bytes[11] === 0x73))
  );
}
