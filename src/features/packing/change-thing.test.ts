import { beforeEach, describe, expect, it, vi } from "vitest";
import { changeThing, type ThingChange } from "./actions";
import { takenInNumbers } from "./amounts";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/refresh", () => ({ refresh: () => {} }));

/** The one row there is, and what was last written to it. */
const kept = vi.hoisted(() => ({
  row: {} as Record<string, unknown>,
  written: {} as Record<string, unknown>,
}));
vi.mock("@/lib/db", () => ({
  unwrap: ({ data }: { data: unknown }) => data,
  unwrapRow: ({ data }: { data: unknown }) => data,
  db: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({ single: async () => ({ data: kept.row }) }),
      }),
      update: (values: Record<string, unknown>) => ({
        eq: async () => {
          kept.written = Object.fromEntries(
            Object.entries(values).filter(([, value]) => value !== undefined),
          );
          return { data: null };
        },
      }),
    }),
  }),
}));

const COAT = {
  name: "White faux fur coat",
  category: "clothing",
  slot: null,
  look: null,
  details: { last: true },
};
const written = async (to: ThingChange) => {
  await changeThing("key", "00000000-0000-4000-8000-000000000001", to);
  return kept.written;
};

describe("one tap in Edit item", () => {
  beforeEach(() => {
    kept.row = { ...COAT };
  });

  it("writes only what it changed", async () => {
    expect(await written({ quantity: 3 })).toEqual({ quantity: 3 });
    expect(await written({ person_id: null })).toEqual({ person_id: null });
    expect(await written({ last: false })).toEqual({ details: {} });
  });

  it("keeps what the thing is under a name of her own", async () => {
    expect(await written({ name: "The fluffy one" })).toEqual({
      name: "The fluffy one",
      slot: "layer",
      look: { is: "White faux fur coat" },
    });
  });

  it("keeps the facts that still fit when it becomes something else", async () => {
    kept.row = {
      ...COAT,
      name: "Phone charger",
      category: "electronics",
      details: { charge: true, last: true },
    };
    expect(await written({ name: "Hair dryer" })).toMatchObject({
      name: "Hair dryer",
      look: null,
      details: { last: true },
    });
  });

  it("takes nothing it doesn't know, such as a tick", async () => {
    const to = { packed: true } as ThingChange;
    await expect(written(to)).rejects.toThrow();
  });
});

describe("How many", () => {
  it.each([
    "Thick socks",
    "Underwear",
    "Black tights",
    "White T-shirts",
  ])("is asked for %s", (name) => expect(takenInNumbers({ name })).toBe(true));
  it.each([
    "White faux fur coat",
    "Passport",
    "Laptop",
    "Red dress",
  ])("isn't asked for %s", (name) =>
    expect(takenInNumbers({ name })).toBe(false));
});
