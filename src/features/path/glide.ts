import { mix } from "./hill";

/**
 * Glides a box to a height, a part of the way with each frame. The way is
 * counted here and not read back from the box: a browser keeps whole pixels
 * only, so the last small steps would leave it where it is, for good.
 */
export function glide(
  box: { scrollTop: number },
  top: number,
  next: (step: () => void) => void,
) {
  let at = box.scrollTop;
  const step = () => {
    at = Math.abs(at - top) < 1.5 ? top : mix(at, top, 0.16);
    box.scrollTop = at;
    if (at !== top) next(step);
  };
  step();
}
