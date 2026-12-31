/**
 * How well the app understands what it is told. Run it with
 *
 *   npm run eval                         the rules alone, on this computer
 *   ANSWERS=<name> npm run eval          and the real AI, from answers/<name>.json
 *   SET=fresh npm run eval               the second set, SET=third the third,
 *                                        SET=surprise what nobody planned for,
 *                                        SET=fourth packing by voice and more
 *
 * See ../README.md for how the answers of the real app are fetched.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { readDraft } from "@/features/add-plan/draft";
import { plan } from "@/features/itinerary/test-plans";
import { parseQuickAdd } from "@/features/packing/quick-add";
import { withAnswers } from "@/features/telling/answers";
import { isTelling, readTold } from "@/features/telling/by-rules";
import type { Facts } from "@/features/telling/facts";
import type { Meant } from "@/features/telling/meant";
import { asLine } from "@/features/telling/spoken";
import type { Told } from "@/features/telling/steps";
import { thing } from "@/features/telling/test-trip";
import { workOut } from "@/features/telling/work-out";
import { type Case, DAYS, GROUPS } from "./cases";
import { FOURTH } from "./fourth-cases";
import { FRESH } from "./fresh-cases";
import { GATES, type Gate } from "./gates";
import { type Got, gotFrom, packGot, planGot } from "./outcome";
import { type Mark, marksFor, vanished } from "./score";
import { SURPRISE } from "./surprise-cases";
import { THIRD } from "./third-cases";

vi.mock("server-only", () => ({}));

/** Sets that never share a score. */
const SETS: Record<string, Record<string, Case[]>> = {
  fresh: FRESH,
  third: THIRD,
  surprise: SURPRISE,
  fourth: FOURTH,
};
const SET = SETS[process.env.SET ?? ""] ?? GROUPS;

const ANN = { id: "ann", name: "Ann" };
const PLANS = [
  plan({
    title: "Pine Lodge",
    category: "lodging",
    status: "booked",
    day: DAYS.fri,
    end_day: DAYS.mon,
    start_time: "15:00",
    end_time: "11:00",
  }),
  plan({
    title: "Dinner at Doc Ponds",
    category: "food",
    status: "booked",
    day: DAYS.fri,
    start_time: "19:00",
    end_time: "20:30",
  }),
  plan({ title: "Skating", start_time: "17:30", end_time: "19:30" }),
  plan({
    title: "Dinner",
    category: "food",
    start_time: "19:45",
    end_time: "21:00",
    location: null,
  }),
  plan({
    title: "Spa",
    category: "downtime",
    start_time: "13:00",
    end_time: "15:00",
    location: null,
  }),
  plan({
    title: "Ski lesson",
    start_time: "09:00",
    end_time: "11:00",
    location: "Pine Mountain, 1 Summit Road",
  }),
];
const THINGS = ["Black boots", "Red dress", "Swimsuit", "Umbrella"].map(
  (name) => thing(name),
);

/** The trip that is packed for, by voice, on the packing screen. */
const BAGS = [
  { id: "green", name: "Green suitcase", kind: "suitcase" },
  { id: "carry-on", name: "Carry-on", kind: "carry_on" },
].map((bag) => ({ ...bag, person_id: ANN.id, inside: null }));
const TO_PACK = [
  thing("Socks", { quantity: 2 }),
  ...[
    "White shirt",
    "Hiking boots",
    "Headphones",
    "Rain jacket",
    "Toothbrush",
  ].map((name) => thing(name)),
];
const HAS_BAGS = {
  plans: PLANS.filter(({ title }) => /lodge|skating/i.test(title)),
  things: TO_PACK,
  bags: BAGS,
};

const facts = ({ hasPlans, isThere, isPacking }: Case): Facts => ({
  trip: { start_date: DAYS.fri, end_date: DAYS.mon },
  now: isThere
    ? { today: DAYS.sat, minutes: 14 * 60 }
    : { today: "2027-03-01", minutes: 12 * 60 },
  around: {
    days: Object.values(DAYS),
    near: isThere ? DAYS.sat : DAYS.fri,
    today: isThere ? DAYS.sat : "2027-03-01",
  },
  plans: hasPlans ? PLANS : [],
  things: hasPlans ? THINGS : [],
  gone: [],
  looks: [],
  people: [ANN, { id: "sam", name: "Sam Lee" }],
  bags: [],
  ...(isPacking && HAS_BAGS),
  who: ANN.id,
  me: ANN.id,
  home: null,
  isUnderWay: isThere === true,
});

/** Some versions of the app ask for fewer ways than these. */
const NO_WAYS = {
  times: async () => new Map(),
  between: async () => null,
  toBook: async () => [],
};

/** Only the version that shows what the rules left out has this. */
const { withWhatIsLost = (told: Meant[]) => told } =
  Object.values(
    import.meta.glob<{ withWhatIsLost?: (told: Meant[]) => Meant[] }>(
      "@/features/telling/left-out.ts",
      { eager: true },
    ),
  )[0] ?? {};

async function byRules(one: Case): Promise<Told> {
  const all = facts(one);
  const told = withWhatIsLost(readTold(one.said, all.around));
  const heard = workOut(told, all);
  return withAnswers(heard, all, NO_WAYS);
}

/** Only the version that asks "Take what?" has this. */
const { isHalfSaid = () => false } =
  Object.values(
    import.meta.glob<{ isHalfSaid?: (text: string) => boolean }>(
      "@/features/add-plan/shorten.ts",
      { eager: true },
    ),
  )[0] ?? {};

/** The panel decides first: a line it takes for one plain plan is that plan. */
function asOnePlan(one: Case): Got[] | null {
  const { said } = one;
  if (isHalfSaid(said)) return [];
  const { around } = facts(one);
  if (isTelling(said, "plan", around)) return null;
  const draft = readDraft(asLine(said), {}, around);
  return draft.title ? [planGot(draft, said)] : [];
}

/** The same line on the packing screen, where a line is things to pack. */
function asThings(one: Case): Got[] | null {
  if (isTelling(one.said, "pack", facts(one).around)) return null;
  return parseQuickAdd(one.said).map(({ name, quantity }) =>
    packGot(name, quantity, false),
  );
}

/** What the phone makes of a line by itself, on the screen it is said on. */
const onPhone = (one: Case) => (one.isPacking ? asThings(one) : asOnePlan(one));

type Way = { name: string; get: (one: Case) => Promise<Got[]> };
type Kept = Record<string, { told: Told; ms: number }>;

const WAYS: Way[] = [
  {
    name: "Rules alone",
    get: async (one) => onPhone(one) ?? gotFrom(await byRules(one)),
  },
  ...(process.env.SET === "surprise"
    ? [
        {
          name: "Rules alone, on the packing screen",
          get: async (one: Case) =>
            asThings(one) ?? gotFrom(await byRules(one)),
        },
      ]
    : []),
];
/** Lines without an answer are left out, so that all ways are held to the same. */
let scored = Object.values(SET).flat();
for (const name of process.env.ANSWERS?.split(",") ?? []) {
  const file = new URL(`./answers/${name}.json`, import.meta.url);
  const kept: Kept = JSON.parse(readFileSync(file, "utf8"));
  scored = scored.filter(({ id }) => id in kept);
  const answer = ({ id }: Case) => gotFrom(kept[id].told);
  WAYS.push(
    {
      name: `${name}, as in the app`,
      get: async (one) => onPhone(one) ?? answer(one),
    },
    ...(process.env.SET === "surprise"
      ? [
          {
            name: `${name}, on the packing screen`,
            get: async (one: Case) => asThings(one) ?? answer(one),
          },
        ]
      : []),
    { name: `${name}, the AI for every line`, get: async (one) => answer(one) },
  );
}

const share = (marks: Mark[]) => {
  const right = marks.filter(({ isRight }) => isRight).length;
  return { right, of: marks.length, share: right / Math.max(1, marks.length) };
};
const percent = (value: number) => `${Math.round(value * 100)}%`;

it("reads what it is told", async () => {
  const table: string[] = [];
  const faults: string[] = [];
  const results = new Map<string, Map<string, Mark[]>>();
  for (const way of WAYS) {
    const marks = new Map<string, Mark[]>();
    for (const one of scored)
      marks.set(one.id, marksFor(one, await way.get(one)));
    results.set(way.name, marks);
  }
  const isWhole = (marks: Mark[]) => marks.every(({ isRight }) => isRight);

  table.push(
    `| | Pass mark | ${WAYS.map((way) => way.name).join(" | ")} |`,
    `|---|---|${WAYS.map(() => "---").join("|")}|`,
  );
  for (const [gate, { says, least }] of Object.entries(GATES)) {
    const cells = WAYS.map((way) => {
      const all = [...(results.get(way.name)?.values() ?? [])];
      const {
        right,
        of,
        share: got,
      } = gate === "whole"
        ? share(
            all.map((marks) => ({
              gate: "whole" as Gate,
              isRight: isWhole(marks),
              says: "",
            })),
          )
        : share(all.flat().filter((mark) => mark.gate === gate));
      return `${percent(got)} (${right} of ${of})${got < least ? " missed" : ""}`;
    });
    table.push(`| ${says} | ${percent(least)} | ${cells.join(" | ")} |`);
  }
  const gone = new Map<string, string[]>();
  for (const { name, get } of WAYS) {
    const all: string[] = [];
    for (const one of scored) {
      const names = vanished(one, await get(one));
      if (names.length > 0) all.push(`${one.id} ${names.join(" ")}`);
    }
    gone.set(name, all);
  }
  table.push(
    `| Named, and nowhere on the list, in so many sentences | 0 | ${WAYS.map(({ name }) => gone.get(name)?.length).join(" | ")} |`,
    "",
    `| Whole sentences right | ${WAYS.map((way) => way.name).join(" | ")} |`,
    `|---|${WAYS.map(() => "---").join("|")}|`,
  );
  for (const [group, all] of Object.entries(SET)) {
    const cases = all.filter((one) => scored.includes(one));
    const cells = WAYS.map(({ name }) => {
      const right = cases.filter(({ id }) =>
        isWhole(results.get(name)?.get(id) ?? []),
      );
      return `${right.length} of ${cases.length}`;
    });
    table.push(`| ${group} | ${cells.join(" | ")} |`);
  }
  for (const way of WAYS) {
    faults.push("", `## ${way.name}: what went wrong`);
    const lost = gone.get(way.name) ?? [];
    if (lost.length > 0) faults.push(`Nowhere on the list: ${lost.join("; ")}`);
    for (const one of scored) {
      const wrong = results
        .get(way.name)
        ?.get(one.id)
        ?.filter(({ isRight }) => !isRight);
      if (!wrong?.length) continue;
      faults.push(`- **${one.id}** "${one.said}"`);
      for (const { gate, says } of wrong) faults.push(`  - ${gate}: ${says}`);
      if (process.env.FULL) {
        faults.push(`  - got: ${JSON.stringify(await way.get(one))}`);
      }
    }
  }
  const report = [...table, ...faults].join("\n");
  if (process.env.REPORT) writeFileSync(process.env.REPORT, `${report}\n`);
  console.log(report);
  expect(scored.length).toBeGreaterThan(0);
});
