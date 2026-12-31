/** How long something takes to come to rest once the finger lets go. */
export const RESTS_MS = 240;

/** A finger's speed is that of its last moment, not of one jump of it. */
const MOMENT_MS = 80;

/**
 * Takes hold of something, to have it follow a finger. `looks` says how it is
 * when the finger has gone so many pixels, which can be anything `between`
 * the two ends. Not by its `style`: the stylesheet has rules that ask after
 * that, so the browser would look through the whole page again at every step.
 */
export function hold(
  part: Element,
  looks: (gone: number) => Keyframe,
  [from, to]: readonly [from: number, to: number],
  options?: Pick<KeyframeAnimationOptions, "pseudoElement">,
) {
  let move = part.animate([looks(from), looks(to)], {
    ...options,
    duration: to - from,
    fill: "both",
  });
  move.pause();
  return {
    to(gone: number) {
      move.currentTime = gone - from;
    },
    /** Lets it glide from one place to another, in `RESTS_MS`. */
    rest(start: number, end: number) {
      const held = move;
      move = part.animate([looks(start), looks(end)], {
        ...options,
        duration: RESTS_MS,
        easing: "cubic-bezier(0.2, 0.8, 0.25, 1)",
        fill: "both",
      });
      held.cancel();
    },
    letGo: () => move.cancel(),
  };
}

/** Where a finger was in its last moment, for how fast it is when it goes. */
export function trail() {
  let steps: { place: number; at: number }[] = [];
  return {
    add(place: number, at: number) {
      steps = [
        ...steps.filter((step) => at - step.at < MOMENT_MS),
        { place, at },
      ];
    },
    /** In pixels a millisecond. Held still at the end, it has none left. */
    speed(place: number, at: number): number {
      const start = steps.find((step) => at - step.at < MOMENT_MS);
      return start ? (place - start.place) / Math.max(at - start.at, 1) : 0;
    },
  };
}
