import { HEADINGS, type HeadingKey, headingOf } from "../headings";
import type { Group } from "./clues";
import type { Suggestion } from "./suggest";

const GROUP_NAMES: Partial<Record<Group, string>> = {
  weather: "For the weather",
  plans: "For your plans",
  "goes-with": "Goes with your things",
  journey: "For the way there",
  usual: "You packed these before",
};

/** Kept together, whatever each of them is offered for. */
const TOGETHER: HeadingKey[] = ["electronics"];

function headingFrom({ name, group }: Suggestion): string {
  const { key, label } = headingOf(name);
  return TOGETHER.includes(key) ? label : (GROUP_NAMES[group] ?? label);
}

/** One heading: what most people bring, and what only waits to be tapped. */
type Under = { label: string; most: Suggestion[]; more: Suggestion[] };

/** So few that all of them fit in sight, without headings in between. */
const FEW = 8;

/** In the order things are suggested; the everyday ones by what they are. */
export function groupsOf(found: Suggestion[]): Under[] {
  const groups = new Map<string, Under>();
  for (const label of [
    ...Object.values(GROUP_NAMES),
    ...Object.values(HEADINGS),
  ]) {
    groups.set(label, { label, most: [], more: [] });
  }
  for (const one of found) {
    const isMore = one.isExtra || one.often !== null;
    groups.get(headingFrom(one))?.[isMore ? "more" : "most"].push(one);
  }
  const all = [...groups.values()];
  const most = all.flatMap((group) => group.most);
  const under =
    most.length > FEW
      ? all
      : [
          { label: "For this trip", most, more: [] },
          ...all.map((group) => ({ ...group, most: [] })),
        ];
  return under.filter(({ most, more }) => most.length + more.length > 0);
}
