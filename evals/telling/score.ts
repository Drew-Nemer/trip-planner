/** Holds what came of a line against what should have. */
import { type Case, DAYS, type Wanted, type WantedPlan } from "./cases";
import type { Gate } from "./gates";
import type { Got } from "./outcome";

export type Mark = { gate: Gate; isRight: boolean; says: string };

type GotPlan = Extract<Got, { do: "plan" }>;

/** A verb at the front, a day or an hour is no part of a name. */
const NO_NAME =
  /^(?:take|catch|go|do|have|get(?! ready)|grab|make|return|head|check into|then|and|maybe|see|say)\b|\b\d{1,2}(?::\d\d|\s?[ap]m)\b|\b(?:mon|tues|wednes|thurs|fri|satur|sun)day\b/i;
const LONGEST = 7;

const PARTS = {
  morning: [240, 720],
  midday: [660, 870],
  afternoon: [720, 1080],
  evening: [1050, 1680],
} as const;

const has = (words: string, one: string) =>
  words
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, "")
    .includes(one.toLowerCase());

const minutes = (at: string) =>
  Number(at.slice(0, 2)) * 60 + Number(at.slice(3, 5));

function marksOfPlan(want: WantedPlan, got: GotPlan): Mark[] {
  const marks: Mark[] = [];
  const mark = (gate: Gate, isRight: boolean, says: string) =>
    marks.push({ gate, isRight, says });
  if (want.day) {
    mark("day", got.day === DAYS[want.day], `${got.title}: ${got.day}`);
  }
  if (want.until) {
    mark("day", got.until === DAYS[want.until], `${got.title} to ${got.until}`);
  }
  if (want.out) {
    mark("time", got.out === want.out, `${got.title}: out ${got.out}`);
  }
  if (want.arrives) {
    const isRight = got.arrives === want.arrives && got.at !== want.arrives;
    mark(
      "time",
      isRight,
      `${got.title}: starts ${got.at}, arrives ${got.arrives}`,
    );
  }
  if (want.at) {
    mark("time", got.at === want.at, `${got.title}: ${got.at}, not ${want.at}`);
  } else if (want.part) {
    const at = got.at ? minutes(got.at) : got.about;
    const [from, to] = PARTS[want.part];
    const isRight = got.at === null && at !== null && at >= from && at < to;
    mark(
      "time",
      isRight,
      `${got.title}: ${got.at ?? got.about}, not ${want.part}`,
    );
  } else if (!want.arrives) {
    mark("invented", got.at === null, `${got.title}: ${got.at} was never said`);
  }
  mark(
    "invented",
    !got.isBooked || want.isBooked === true || want.kind === "stay",
    `${got.title}: nobody said it is booked`,
  );
  if (want.isBooked) {
    mark("words", got.isBooked, `${got.title}: that it is booked got lost`);
  }
  for (const word of want.keeps ?? []) {
    mark("words", has(got.words, word), `${got.title}: "${word}" got lost`);
  }
  if (want.kind) {
    mark("kind", got.kind === want.kind, `${got.title}: ${got.kind}`);
  }
  const isShort = got.title.split(/\s+/).length <= LONGEST;
  mark(
    "name",
    isShort && want.name.test(got.title) && !NO_NAME.test(got.title),
    `"${got.title}"`,
  );
  return marks;
}

function isIt(want: Wanted, got: Got): boolean {
  switch (want.do) {
    case "plan":
      return got.do === "plan" && want.name.test(got.words);
    case "change":
      return (
        (got.do === "change" && want.of.test(got.was)) ||
        (want.mayAsk === true &&
          got.do === "ask" &&
          isIt({ ...want, mayAsk: undefined }, JSON.parse(got.between[0])) &&
          JSON.parse(got.between[0]).at === want.at)
      );
    case "drop":
    case "book":
      return got.do === want.do && want.of.test(got.was);
    case "pack":
    case "tick":
    case "leave":
      return (
        got.do === want.do &&
        want.things.some((thing) => got.names.some((name) => thing.test(name)))
      );
    case "todo":
      return got.do === "todo" && want.name.test(got.name);
    case "wear":
      return (
        got.do === "wear" &&
        want.to.test(got.to) &&
        want.on.every((piece) => got.on.some((name) => piece.test(name)))
      );
    case "ask":
      return (
        got.do === "ask" && got.between.every((one) => want.between.test(one))
      );
    case "answer":
      return got.do === "answer" && want.says.test(got.says);
  }
}

const shown = (one: Wanted) =>
  one.do === "plan" || one.do === "todo"
    ? `${one.do} ${one.name}`
    : `${one.do} ${JSON.stringify(one, (_, value) => (value instanceof RegExp ? String(value) : value))}`;

/** Every single thing that was right or wrong about one line. */
export function marksFor({ wants, mayAdd, keeps }: Case, all: Got[]): Mark[] {
  const marks: Mark[] = (keeps ?? []).map((word) => ({
    gate: "words",
    isRight: all.some((got) => got.do === "plan" && has(got.words, word)),
    says: `"${word}" got lost`,
  }));
  const left = [...all];
  const takeOut = (want: Wanted) => {
    // The plan whose name has it comes before one that only mentions it.
    const byName =
      want.do === "plan"
        ? left.findIndex(
            (got) => got.do === "plan" && want.name.test(got.title),
          )
        : -1;
    const at = byName >= 0 ? byName : left.findIndex((got) => isIt(want, got));
    return at < 0 ? null : left.splice(at, 1)[0];
  };
  for (const want of wants) {
    if (want.do === "pack") {
      // Each thing is a row of its own.
      for (const thing of want.things) {
        const got = takeOut({ do: "pack", things: [thing] });
        marks.push({
          gate: "found",
          isRight: got !== null,
          says: `to pack: ${thing}`,
        });
      }
      continue;
    }
    if (want.do === "tick" || want.do === "leave") {
      const names: string[] = [];
      for (let got = takeOut(want); got; got = takeOut(want)) {
        if ("names" in got) names.push(...got.names);
      }
      for (const thing of want.things) {
        marks.push({
          gate: "found",
          isRight: names.some((name) => thing.test(name)),
          says: `${want.do}: ${thing}`,
        });
      }
      continue;
    }
    const got = takeOut(want);
    marks.push({ gate: "found", isRight: got !== null, says: shown(want) });
    if (want.do === "plan" && got?.do === "plan") {
      marks.push(...marksOfPlan(want, got));
    }
    if (want.do === "change" && got?.do === "change") {
      if (want.day) {
        const isRight = got.day === DAYS[want.day];
        marks.push({ gate: "day", isRight, says: `${got.was}: ${got.day}` });
      }
      if (want.at) {
        const isRight = got.at === want.at;
        marks.push({
          gate: "time",
          isRight,
          says: `${got.was}: ${got.at}, not ${want.at}`,
        });
      }
      if (want.name) {
        const isRight = want.name.test(got.name);
        marks.push({ gate: "words", isRight, says: `${got.was}: ${got.name}` });
      }
    }
  }
  const madeUp = left.filter(
    (got) =>
      got.do !== "unread" &&
      !(got.do === "answer") &&
      !(got.do === "plan" && mayAdd?.test(got.title)),
  );
  marks.push({
    gate: "invented",
    isRight: madeUp.length === 0,
    says: `also made: ${madeUp.map((got) => ("title" in got ? got.title : JSON.stringify(got))).join("; ")}`,
  });
  return marks;
}
