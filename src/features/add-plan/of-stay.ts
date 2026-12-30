/**
 * "Check in at 3" and "check out at 11" are about the place they stay at. When
 * that is on the trip already they go onto it, and are no plans of their own.
 */
import { nameKey } from "@/features/packing/words";
import type { Activity } from "@/lib/database.types";
import type { Draft } from "./draft";

/** Coming to stay, or leaving again. */
export type StaySide = "in" | "out";

type AnyStay = Pick<
  Activity,
  | "category"
  | "status"
  | "title"
  | "day"
  | "end_day"
  | "start_time"
  | "end_time"
>;

const IN = /^check(?:ing)?[\s-]*in$/i;
const OUT = /^check(?:ing)?[\s-]*out\b/i;

export function sideOf({ title, category }: Pick<Draft, "title" | "category">) {
  if (IN.test(title)) return "in";
  return category === "lodging" && OUT.test(title) ? "out" : null;
}

/** The day they come or leave. */
export const dayOfSide = (
  { day, end_day }: Pick<Activity, "day" | "end_day">,
  side: StaySide,
) => (side === "in" ? day : (end_day ?? day));

/** The one stay a line is about, or null where it is none, or one of two. */
export function ofStay<Stay extends AnyStay>(
  draft: Pick<Draft, "title" | "category" | "day" | "isDayOpen" | "when">,
  plans: Stay[],
): { stay: Stay; side: StaySide } | null {
  const said = sideOf(draft);
  // "Check in at Pine Lodge at 3", which is there already without an hour.
  const isNamed =
    !said &&
    draft.category === "lodging" &&
    draft.when !== null &&
    "at" in draft.when;
  if (!said && !isNamed) return null;
  const side: StaySide = said ?? "in";
  const stays = plans.filter(
    ({ category, status, title }) =>
      category === "lodging" &&
      status !== "skipped" &&
      status !== "idea" &&
      (said || nameKey(title) === nameKey(draft.title)),
  );
  const only = (some: Stay[]) =>
    some.length === 1 ? { stay: some[0], side } : null;
  const there = stays.filter((stay) => dayOfSide(stay, side) === draft.day);
  // Of two on one day it is the one that has no hour yet.
  const isBare = (stay: Stay) =>
    stay[side === "in" ? "start_time" : "end_time"] === null;
  return (
    only(there) ??
    only(there.filter(isBare)) ??
    (draft.isDayOpen ? (only(stays) ?? only(stays.filter(isBare))) : null)
  );
}

/** What was said with it, under what is known of the stay already. */
export const stayNotes = (was: string | null, note: string | null) =>
  note && !was?.includes(note)
    ? { notes: [was, note].filter(Boolean).join("\n") }
    : {};

/** The line as it goes onto that stay: on its day, and with nothing to ask. */
export const onStay = (
  draft: Draft,
  { stay, side }: { stay: AnyStay; side: StaySide },
): Draft => ({
  ...draft,
  day: dayOfSide(stay, side),
  isDayOpen: false,
  until: null,
  open: [],
});
