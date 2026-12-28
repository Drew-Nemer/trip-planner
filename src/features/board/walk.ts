import { type PathPoint, pointAt } from "./land";

/** How she is drawn at one moment: where, how far off the ground, leaning. */
export type Step = { point: PathPoint; hop: number; lean: number };

/** Long ways are walked faster, so none takes more than a few seconds. */
const timeFor = (far: number) => Math.min(2600, 420 + Math.abs(far) * 2.1);

const HOP = 7;
const LEAN = 3.5;
/** From one step to the next, in pixels. */
const STRIDE = 22;

/**
 * Walks along the path from one distance to another, drawing every step.
 * Gives back a way to stop, and calls `arrived` only if nobody did.
 */
export function walk(
  path: PathPoint[],
  from: number,
  to: number,
  draw: (step: Step, part: number) => void,
  arrived: () => void,
): () => void {
  const far = to - from;
  const time = timeFor(far);
  let begun: number | null = null;
  let frame = requestAnimationFrame(function step(now) {
    begun ??= now;
    const t = Math.min(1, (now - begun) / time);
    const part = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
    const stride = Math.sin((Math.abs(far * part) / STRIDE) * Math.PI);
    draw(
      {
        point: pointAt(path, from + far * part),
        hop: t < 1 ? Math.abs(stride) * HOP : 0,
        lean: t < 1 ? stride * LEAN : 0,
      },
      part,
    );
    if (t < 1) frame = requestAnimationFrame(step);
    else arrived();
  });
  return () => cancelAnimationFrame(frame);
}
