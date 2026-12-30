/**
 * The time the columns of a wheel are turned to, in minutes. They can come to
 * rest one after the other, before the first is drawn, so each starts from the
 * latest. A time that is refused counts for nothing: the wheel goes back, and
 * so does this, or the next column would bring the refused hour along.
 */
export function turnedTime(at: number) {
  let shown = at;
  let latest = at;
  return {
    /** What the plan says now. */
    show(minutes: number) {
      shown = minutes;
      latest = minutes;
    },
    async turn(
      next: (now: number) => number,
      keep: (minutes: number) => Promise<boolean>,
    ): Promise<boolean> {
      const asked = next(latest);
      latest = asked;
      const isKept = await keep(asked);
      if (!isKept && latest === asked) latest = shown;
      return isKept;
    },
  };
}
