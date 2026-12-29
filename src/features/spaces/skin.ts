import { SKIN_TONES } from "@/features/outfits/croquis/croquis";

/**
 * Skin as one path from light to deep. It runs through the six tones the
 * picker used to offer, and a little past them at both ends, so a tone saved
 * back then sits exactly on it. A person's tone is saved as its color, which
 * is why changing this path never changes anyone who has already picked.
 */
export const SKIN_PATH = ["#fcf0e7", ...SKIN_TONES, "#35211a"];

/** What a screen reader says at each color of the path. */
const NAMES = [
  "Very light",
  "Light",
  "Light medium",
  "Medium",
  "Medium deep",
  "Deep",
  "Very deep",
  "Deepest",
];

/** Steps from one color of the path to the next: fine enough to look smooth. */
const BETWEEN = 12;
export const SKIN_STEPS = (SKIN_PATH.length - 1) * BETWEEN;

const channels = (hex: string) =>
  [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));

/** The color this many steps along the path, from 0 to SKIN_STEPS. */
export function skinAt(step: number): string {
  const place = Math.max(0, Math.min(SKIN_STEPS, step)) / BETWEEN;
  const from = Math.min(SKIN_PATH.length - 2, Math.floor(place));
  const [a, b] = [channels(SKIN_PATH[from]), channels(SKIN_PATH[from + 1])];
  return `#${a
    .map((value, i) => Math.round(value + (b[i] - value) * (place - from)))
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("")}`;
}

/** The step nearest to a color, also for one that is not on the path. */
export function skinStep(hex: string): number {
  const wanted = channels(hex);
  let nearest = 0;
  let least = Number.POSITIVE_INFINITY;
  for (let step = 0; step <= SKIN_STEPS; step++) {
    const distance = channels(skinAt(step)).reduce(
      (sum, value, i) => sum + (value - wanted[i]) ** 2,
      0,
    );
    if (distance < least) {
      least = distance;
      nearest = step;
    }
  }
  return nearest;
}

export const skinName = (step: number) => NAMES[Math.round(step / BETWEEN)];
