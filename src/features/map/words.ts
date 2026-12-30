/** What the plate under a pin says. */
import { stayName, stayPhrase } from "@/features/itinerary/days";
import { asMaybe } from "@/features/itinerary/kinds";
import { formatMonthDay, formatTime } from "@/lib/dates";
import type { Numbered, Pin } from "./pins";
import type { WidthOf } from "./ruler";

export type Words = {
  /** Its places in the order of the day: "2", or "2, 3". */
  number: string | null;
  /** "7:30 PM" on a day, "Jun 12 to 15" on the whole trip. */
  when: string | null;
  name: string;
};

/** "2", "2, 5", or "2 to 5" for several in a row. */
export function numbersIn(numbers: number[]): string {
  const runs: number[][] = [];
  for (const number of numbers) {
    const run = runs.at(-1);
    if (run && run[run.length - 1] === number - 1) run.push(number);
    else runs.push([number]);
  }
  return runs
    .map((run) =>
      run.length > 2 ? `${run[0]} to ${run[run.length - 1]}` : run.join(", "),
    )
    .join(", ");
}

/** "Jun 12", "Jun 12 to 15", "Jun 30 to Jul 2". */
export function datesOf(days: string[]): string {
  const [first, last] = [days[0], days[days.length - 1]].map(formatMonthDay);
  if (first === last) return first;
  const month = `${first.split(" ")[0]} `;
  return `${first} to ${last.startsWith(month) ? last.slice(month.length) : last}`;
}

/** "Hotel Monaco", "Home": what a place to sleep is called. */
function baseName(halts: Numbered[]): string {
  const stay = halts.find(({ stop }) => stop?.plan.category === "lodging");
  if (stay?.stop) return sentence(stayPhrase(stay.stop.plan.title));
  const base = halts.find((halt) => halt.base)?.base;
  return base ? sentence(base.name) : "";
}

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function nameOf(halt: Numbered): string {
  if (!halt.stop) return baseName([halt]);
  const { stop } = halt;
  if (stop.checkOut) return "Check out";
  if (stop.plan.status === "idea") return asMaybe(stop.name);
  return stop.plan.category === "lodging" ? stayName(stop.name) : stop.name;
}

/** About how wide words are, until they can be measured. */
const guess: WidthOf = (text) => text.length * 6.1 + 12;
/** Letters may come out a hair wider than they were measured. */
const SPARE = 2;
const LINE = 15;
/** Its number, with the space after it. A comma and a space are narrow. */
const CHIP = { digit: 7.8, letter: 6.4, thin: 3.6, around: 16, least: 25 };
const AROUND = { across: 16, beside: 12, down: 9 };

function chipSize(number: string): number {
  const letters = [...number].map((one) =>
    /\d/.test(one) ? CHIP.digit : /[ ,]/.test(one) ? CHIP.thin : CHIP.letter,
  );
  const wide = letters.reduce((sum, one) => sum + one, CHIP.around);
  return Math.max(CHIP.least, Math.ceil(wide));
}

/** About how large a plate is, to know whether it has the room. */
export function plateSize(
  { number, when, name }: Words,
  most: number,
  widthOf: WidthOf = guess,
): { wide: number; low: number; small: number; text: number } {
  const chip = number ? chipSize(number) : 0;
  const words = name.split(" ");
  const inFull = widthOf(name, 800);
  const isLong = inFull > most;
  // A long name takes two lines, broken where they come out most alike.
  const halves = words.map((_, index) =>
    Math.max(
      widthOf(words.slice(0, index + 1).join(" "), 800),
      widthOf(words.slice(index + 1).join(" "), 800),
    ),
  );
  const text = Math.min(
    most,
    Math.max(
      isLong ? Math.min(...halves) : inFull,
      when ? widthOf(when, 600) : 0,
    ) + SPARE,
  );
  const lines = (when ? 1 : 0) + (isLong && words.length > 1 ? 2 : 1);
  return {
    wide: chip + text + (number ? AROUND.beside : AROUND.across),
    low: lines * LINE + AROUND.down,
    small: chip,
    text: isLong ? text : most,
  };
}

/** Up to this many plans at one pin are not a town yet. */
const FEW = 3;

/**
 * The town a pin is in: the one of the first night there, since on the day
 * they leave they are in the next one by the evening.
 */
function townOf(
  halts: Numbered[],
  townOn: (day: string) => string | null,
): string | null {
  const stay = halts.find(({ stop }) => stop?.plan.category === "lodging");
  const { day } = stay?.stop?.plan ?? halts[0];
  return townOn(day)?.split(",")[0].trim() || null;
}

/** Each plan once: a stay is checked into and out of. */
const plansIn = (halts: Numbered[]) => [
  ...new Set(halts.flatMap(({ stop }) => (stop ? [stop.plan.id] : []))),
];

export function wordsOf(
  pin: Pin,
  {
    numbers,
    isTrip,
    townOn,
  }: {
    numbers: ReadonlyMap<string, number>;
    /** The whole trip says days where one day says hours. */
    isTrip: boolean;
    townOn: (day: string) => string | null;
  },
): Words {
  const { halts, isBase } = pin;
  const days = [...new Set(halts.map(({ day }) => day))].sort();
  const own = halts.flatMap(({ key }) => numbers.get(key) ?? []);
  const number = own.length > 0 && !isTrip ? numbersIn(own) : null;
  const plans = plansIn(halts);

  if (isTrip) {
    const when = datesOf(days);
    if (plans.length <= 1) {
      const [halt] = halts;
      return { number, when, name: isBase ? baseName(halts) : nameOf(halt) };
    }
    const [halt] = halts;
    const own = isBase ? baseName(halts) : nameOf(halt);
    // The stay with all that is around it is the town.
    const town = plans.length > FEW && townOf(halts, townOn);
    return { number, when, name: town || `${own} + ${plans.length - 1}` };
  }

  // Where they sleep keeps its name, whatever else goes on around it.
  if (isBase) {
    const around = halts.filter(({ key }) => numbers.has(key)).length;
    const more = around > 0 ? ` + ${around}` : "";
    return { number, when: null, name: `${baseName(halts)}${more}` };
  }
  const planned = halts.filter(({ key }) => numbers.has(key));
  const [first] = planned.length > 0 ? planned : halts;
  const others = plans.length - 1;
  return {
    number,
    when: first.stop?.time ? formatTime(first.stop.time) : null,
    name: others > 0 ? `${nameOf(first)} + ${others}` : nameOf(first),
  };
}
