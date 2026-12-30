import { beforeEach, expect, it, vi } from "vitest";
import { addWhileLeaving } from "./actions";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh: () => {} }));
vi.mock("@/features/trips/queries", () => ({
  getTrip: async () => ({ id: "trip", space_id: "space", repacking_since: "" }),
}));

const rows = vi.hoisted(() => ({ all: [] as Record<string, unknown>[] }));
vi.mock("@/lib/db", () => ({
  unwrap: ({ data }: { data: unknown }) => data,
  db: () => ({
    from: () => ({
      select: () => {
        const query: object = Object.assign(
          Promise.resolve({ data: rows.all.map((row) => ({ ...row })) }),
          { eq: () => query, order: () => query },
        );
        return query;
      },
      update: (values: object) => ({
        eq: async (_: string, id: string) => {
          Object.assign(rows.all.find((row) => row.id === id) ?? {}, values);
          return { data: null };
        },
      }),
    }),
  }),
}));

const charger = (id: string) => ({
  id,
  name: "Phone charger",
  category: "electronics",
  details: {},
  packed: true,
  home: null,
});
const find = () =>
  addWhileLeaving(
    "key",
    "00000000-0000-4000-8000-000000000002",
    { day: "2027-01-03", kind: "home" },
    { text: "phone charger", as: "spot", spot: "plug" },
  );
const answers = () => rows.all.map(({ home }) => home);

beforeEach(() => {
  rows.all = [charger("hers"), charger("his")];
});

it("puts one of two chargers in the bag when one was found", async () => {
  expect(await find()).toEqual({ fresh: [], known: ["hers"] });
  expect(answers()).toEqual(["packed", null]);
  expect(await find()).toEqual({ fresh: [], known: ["his"] });
  expect(answers()).toEqual(["packed", "packed"]);
});
