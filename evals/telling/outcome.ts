/**
 * What came of a line, in a form that can be compared: from the rules on this
 * computer, or from an answer of the real app that was kept as a file.
 */
import type { Told } from "@/features/telling/steps";
import type { PackingCategory } from "@/lib/database.types";

export type Got =
  | {
      do: "plan";
      title: string;
      day: string | null;
      /** "HH:MM", or null where there is no hour. */
      at: string | null;
      /** Minutes where it stands without an hour: an evening, a lunch. */
      about: number | null;
      arrives: string | null;
      kind: string;
      until: string | null;
      /** When they leave a stay. The first answers were kept without it. */
      out: string | null;
      isBooked: boolean;
      /** All its words: name, notes and place. */
      words: string;
    }
  | { do: "change"; was: string; name: string; day: string; at: string | null }
  | { do: "drop" | "book"; was: string }
  | {
      do: "pack";
      names: string[];
      quantity: number;
      /** Bought there, so it is only on the list for going home. */
      isGot: boolean;
      bag?: string;
      /** Where the AI files what the app itself has no word for. */
      group?: PackingCategory;
    }
  | { do: "tick" | "leave"; names: string[] }
  | { do: "place"; names: string[]; into: string }
  | { do: "count"; names: string[]; many: number }
  | { do: "todo"; name: string; due: string | null }
  | { do: "wear"; on: string[]; to: string }
  | { do: "reach"; was: string }
  | { do: "ask"; between: string[] }
  | { do: "answer"; says: string }
  /** It says that it did not understand this. */
  | { do: "unread"; said: string };

const PARTS: Record<string, number> = {
  morning: 540,
  lunch: 750,
  afternoon: 900,
  dinner: 1110,
  evening: 1230,
};
const KINDS: Record<string, string> = {
  food: "meal",
  travel: "travel",
  lodging: "stay",
};
const two = (value: number) => String(value).padStart(2, "0");
const clock = (minutes: number) =>
  `${two(Math.floor(minutes / 60) % 24)}:${two(minutes % 60)}`;

type Loose = Record<string, unknown>;

/** One draft of a plan, as the list or the panel shows it. */
export function planGot(draft: Loose, line = ""): Got {
  const when = draft.when as Loose | null;
  const at = when && "at" in when ? (when.at as number) : null;
  const part = when && "part" in when ? PARTS[when.part as string] : null;
  const by = when && "by" in when ? String((when.by as Loose).says) : "";
  const note = String(draft.note ?? "");
  const place = JSON.stringify(draft.place ?? "");
  const said = `${draft.title} ${note} ${place} ${by}`;
  const gets = said.match(
    /arriv\w* (?:at|by|around) (\d{1,2}):?(\d\d)? ?([ap])m/i,
  );
  const arrives =
    typeof draft.arrives === "number"
      ? clock(draft.arrives)
      : gets
        ? clock(
            (Number(gets[1]) % 12) * 60 +
              Number(gets[2] ?? 0) +
              (gets[3].toLowerCase() === "p" ? 720 : 0),
          )
        : null;
  const category = String(draft.category);
  return {
    do: "plan",
    title: String(draft.title),
    day: (draft.day as string) ?? null,
    at: at === null ? null : clock(at),
    about: part ?? (by ? (/dinner/.test(by) ? 1110 : 750) : null),
    arrives,
    kind: KINDS[category] ?? "activity",
    until: (draft.until as string) ?? null,
    out: typeof draft.out === "number" ? clock(draft.out) : null,
    isBooked: draft.status === "booked",
    words: said || line,
  };
}

/** One thing for the packing list. */
export const packGot = (
  name: string,
  quantity: number,
  isGot: unknown,
  { bag, group }: { bag?: string; group?: PackingCategory } = {},
): Got => ({
  do: "pack",
  names: [name],
  quantity,
  isGot: isGot === true,
  ...(bag && { bag }),
  ...(group && { group }),
});

const named = (items: unknown) =>
  (items as { name: string }[]).map(({ name }) => name);

/** The kept answers have only its name. */
const bagOf = ({ bag }: Loose) =>
  typeof bag === "string" ? bag : (bag as { name: string } | null)?.name;

function stepGot(step: Loose): Got {
  switch (step.do) {
    case "plan":
      return planGot(step.draft as Loose);
    case "change": {
      const was = step.was as Loose;
      const now = step.now as Loose;
      const start = now.start_time as string | null;
      const isOnlyBooked =
        was.status !== "booked" &&
        now.status === "booked" &&
        was.start_time === now.start_time &&
        was.day === now.day;
      if (isOnlyBooked) return { do: "book", was: String(was.title) };
      return {
        do: "change",
        was: String(was.title),
        name: `${now.title} ${now.location ?? ""}`,
        day: String(now.day),
        at: start?.slice(0, 5) ?? null,
      };
    }
    case "drop":
      return { do: "drop", was: String((step.plan as Loose).title) };
    case "pack":
      return packGot(
        String(step.name),
        Number(step.quantity ?? 1),
        step.isGot,
        { bag: bagOf(step), group: step.group as PackingCategory | undefined },
      );
    case "amount":
      return {
        do: "count",
        names: [(step.item as { name: string }).name],
        many: Number(step.quantity),
      };
    case "place":
      return {
        do: "place",
        names: named(step.items),
        into: bagOf(step) ?? "",
      };
    case "tick":
      return { do: "tick", names: named(step.items) };
    case "leave":
      return { do: "leave", names: named(step.items) };
    case "todo":
      return {
        do: "todo",
        name: String(step.title),
        due: (step.due as string) ?? null,
      };
    case "wear": {
      const to = step.for as Loose | null;
      const plan = (to?.plan ?? (to?.told as Loose)?.draft) as Loose | null;
      return {
        do: "wear",
        on: [...named(step.on), ...(step.made as string[])],
        to: String(plan?.title ?? ""),
      };
    }
    case "reach":
      return { do: "reach", was: String((step.plan as Loose).title) };
    default:
      return { do: "unread", said: JSON.stringify(step) };
  }
}

/** All that the list "Is this right?" would show for a line. */
export function gotFrom({ heard, rest }: Told): Got[] {
  const rows = heard.map(({ may }): Got => {
    const steps = may as unknown as Loose[];
    if (steps.length === 1) return stepGot(steps[0]);
    return {
      do: "ask",
      between: steps.map((step) => JSON.stringify(stepGot(step))),
    };
  });
  const others = rest.map(({ said, why, isSo, isQuestion }): Got => {
    if (isQuestion && isSo) return { do: "answer", says: why ?? "" };
    return { do: "unread", said };
  });
  return [...rows, ...others];
}
