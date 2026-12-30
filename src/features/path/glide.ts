import { mix } from "./hill";

/** While a page opens, it can take so many frames to get its full height. */
const PATIENCE = 60;

/**
 * Glides a box to a height, a part of the way with each frame, or jumps there.
 * The way is counted here and not read back from the box: a browser keeps
 * whole pixels only, so the last small steps would leave it where it is, for
 * good. Where the page still ends before the goal, it waits for a moment.
 */
export function glide(
  box: { scrollTop: number },
  top: number,
  next: (step: () => void) => void,
  how: "glide" | "jump" = "glide",
) {
  let at = how === "jump" ? top : box.scrollTop;
  let left = PATIENCE;
  const step = () => {
    at = Math.abs(at - top) < 1.5 ? top : mix(at, top, 0.16);
    box.scrollTop = at;
    if (at !== top) return next(step);
    if (Math.abs(box.scrollTop - top) >= 1.5 && left-- > 0) next(step);
  };
  step();
}
