/**
 * The look of a row on the sky. The row itself carries `data-over` once it
 * is past and `data-dark` when night is behind it, and what is in it follows.
 */

/**
 * As wide as the list, in the middle of the page, and out of the way of a
 * panel beside it: `--aside` is set where that panel is styled.
 */
export const LIST_WIDTH =
  "relative left-[var(--aside,0px)] mx-auto w-full max-w-155 transition-[left] duration-200 motion-reduce:transition-none";

/** The time on the left, then the rest. */
export const ROW_COLUMNS = `${LIST_WIDTH} z-2 grid grid-cols-[3.125rem_minmax(0,1fr)] gap-x-2 pr-2.5 pl-1.5`;

/** Frosted white: clearer once it is over, a little less so at night. */
export const SKY_GLASS =
  "border border-white/85 bg-white/86 shadow-[inset_0_1px_0_rgb(255_255_255/0.9),0_14px_30px_-18px_rgb(34_58_74/0.55)] group-data-over/row:bg-white/62 group-data-over/row:group-data-dark/row:bg-white/78";

/** A plan. No blur: only the sky's own soft color is behind it. */
export const SKY_BAR = `${SKY_GLASS} rounded-[1.125rem] text-[#111114]`;

/** Behind words that stand where neither ink nor white reads well. */
export const SKY_PILL =
  "group-data-frost/row:rounded-xl group-data-frost/row:bg-white/80 group-data-frost/row:text-[#111114]";

/** Small words in a bar: soft, but never pale. */
export const SKY_SOFT = "text-[#4a4a55]";
/** Something wrong, readable on every bar by day and by night. */
export const SKY_WRONG = "text-[#a3190f]";
/**
 * What is still to get for a plan. Months ahead it is only said, in ink; it
 * turns red in the last week, like what is still to pack (`PackingTone`).
 */
export const SKY_TO_GET = "text-[var(--to-pack-ink,#a3190f)]";

/** More people than this on one row would cover the plan's name. */
export const MOST_STANDING = 2;

/**
 * What whoever stands on a bar takes of its width: 44 pixels for one, 66 for
 * two, who stand close. On the line above it their heads need it as well.
 */
export const STANDING_ROOM = ["pr-3", "pr-12.5", "pr-19"];
/** The same in half a row, where a phone has them above the words. */
export const HALF_STANDING_ROOM = ["md:pr-3", "md:pr-12.5", "md:pr-19"];

/** "7:15", with the half of the day left to the sky and to screen readers. */
export function shortClock(clock: string): string {
  const hour = Number(clock.slice(0, 2)) % 12 || 12;
  return `${hour}:${clock.slice(3, 5)}`;
}

export function toMinutes(clock: string): number {
  return Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));
}

export function toClock(minutes: number): string {
  const at = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(at / 60)).padStart(2, "0")}:${String(at % 60).padStart(2, "0")}`;
}
