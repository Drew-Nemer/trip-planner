/**
 * "Sunday brunch, skating and then a movie" is all on Sunday. A model now and
 * then leaves the day out, and the plans land on the day in view without a
 * word. So a day she named and no plan got goes to the plans told after it.
 */
import type { Around } from "@/features/add-plan/day-in-line";
import { formatWeekday } from "@/lib/dates";

type Read = {
  do: string;
  what: string;
  day: string | null;
  lastDay: string | null;
  note?: string | null;
  newName?: string | null;
};
type Told<R> = { said: string; may: R[]; isQuestion?: boolean };

/** Not "until Sunday", "move it to Sunday" or "Sunday's best". */
const NAMED =
  /(?<!\b(?:until|till?|through|thru|before|by|since|after|from|to|than|not|black|good|easter|super)\s(?:next |this )?)\b(sun|mon|tues|wednes|thurs|fri|satur)day\b(?!['’]s)/gi;
/** Counted from another day, which only the model can do. */
const COUNTED =
  /\b(?:today|tonight|tomorrow|(?:next|following|same|other|every|each|first|last) (?:day|night|morning)|day (?:after|before))\b/i;

/** "Okay so on Sunday": this early it stands for all that follows. */
const OPENING = 20;

const inWords = (text: string) => text.toLowerCase().replace(/[’‘]/g, "'");

export function withDayNamed<R extends Read, T extends Told<R>>(
  told: T[],
  spoken: string,
  { days }: Around,
): T[] {
  const text = inWords(spoken);
  if (COUNTED.test(text)) return told;
  const reads = told.flatMap(({ may }) => may);
  const elsewhere = inWords(
    [
      ...told.filter((one) => one.isQuestion).map(({ said }) => said),
      ...reads.flatMap(({ do: does, what, note, newName }) => [
        does === "plan" ? "" : what,
        note ?? "",
        newName ?? "",
      ]),
    ].join(" "),
  );
  const named = [...text.matchAll(NAMED)].map((match) => {
    const on = days.filter((day) => inWords(formatWeekday(day)) === match[0]);
    const isElsewhere = elsewhere.includes(match[0]);
    return {
      at: match.index,
      day: on.length === 1 ? on[0] : null,
      isElsewhere,
    };
  });
  // Two Sundays, or a day that isn't on the trip: that is asked, not guessed.
  if (named.some(({ day }) => !day)) return told;
  const isLost = ({ day, isElsewhere }: (typeof named)[number]) =>
    !isElsewhere &&
    !reads.some((read) => read.day === day || read.lastDay === day);
  // "Skating at 2, dinner at 7, all on Sunday" names it at the end.
  const ends = told.map(({ said }) => {
    const at = text.indexOf(inWords(said));
    return at < 0 ? null : at + said.length;
  });
  const [first] = named;
  const isOnlyDay = named.every(({ day }) => day === first?.day);
  const isForAll =
    isOnlyDay && first && ends.every((end) => (end ?? 0) <= first.at);
  return told.map((one, index) => {
    const end = ends[index] ?? (isOnlyDay && first?.at < OPENING ? OPENING : 0);
    const last = isForAll ? first : named.findLast(({ at }) => at < end);
    if (!last || !isLost(last) || one.isQuestion) return one;
    const may = one.may.map((read) =>
      read.do === "plan" && !read.lastDay ? { ...read, day: last.day } : read,
    );
    return { ...one, may };
  });
}
