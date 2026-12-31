import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Activity } from "@/lib/database.types";
import { fakeApi } from "@/lib/fake-api";
import type { PlanFields } from "./change-plan";
import { LOOSE_TIMES, type LooseTime } from "./loose-time";
import { FRI, lodge, MON, plan, SAT, SUN, TRIP } from "./test-plans";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  refresh: () => {},
  io: async () => {},
  cacheLife: () => {},
  cacheTag: () => {},
}));
vi.mock("next/server", () => ({ after: () => {} }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
  headers: async () => new Headers(),
}));
vi.mock("@/features/travel/locate-trip", () => ({
  locateTrip: async () => {},
}));

const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [TRIP_ID, SPACE, SKATING, ONE, TWO, KIM, ALEX, LODGE] = [
  1, 2, 3, 4, 5, 6, 7, 8,
].map(uuid);

const skating = (fields: Partial<Activity> = {}) =>
  plan({
    title: "Skating",
    id: SKATING,
    trip_id: TRIP_ID,
    space_id: SPACE,
    ...fields,
  });

/** The plans of one trip, which keep what is saved to them. */
function saved(...plans: Activity[]) {
  fakeApi(({ did, where, body }) => {
    if (did === "GET trips") {
      return [{ ...TRIP, id: TRIP_ID, space_id: SPACE, travel_mode: "drive" }];
    }
    if (did === "GET spaces") return [{ id: SPACE }];
    if (!did.endsWith(" activities")) return [];
    const found = plans.filter((one) =>
      [...where].every(([field, wanted]) => {
        const value = one[field as keyof Activity];
        if (wanted === "is.null") return value === null;
        return !wanted.startsWith("eq.") || wanted === `eq.${value}`;
      }),
    );
    if (did === "PATCH activities") {
      for (const one of found) Object.assign(one, body);
    }
    return found.map((one) => ({ ...one }));
  });
  return plans;
}

const undo = async (before: unknown) =>
  (await import("./change-actions")).putBackPlans("key", before as never);
const place = async (id: string, spot: unknown) =>
  (await import("@/features/shelf/actions")).placePlan(
    "key",
    id,
    spot as never,
  );
const at = (key: LooseTime) =>
  LOOSE_TIMES.find((part) => part.key === key)?.at ?? null;
const STAYS = "Skating has changed since, so it stays as it is now";

beforeEach(() => void vi.resetModules());

/**
 * Every field of a plan that can be changed: what it was, what this phone made
 * of it, and what the other phone chose after that. A new field doesn't
 * compile until it has a line here.
 */
const FIELDS: {
  [Field in keyof PlanFields]-?: [
    was: PlanFields[Field],
    is: PlanFields[Field],
    theirs: PlanFields[Field],
  ];
} = {
  title: ["Rink", "Skating", "Ice skating"],
  category: ["activity", "food", "downtime"],
  status: ["planned", "idea", "booked"],
  day: [SAT, SUN, MON],
  start_time: ["17:30:00", "18:00:00", "19:00:00"],
  end_time: [null, "20:00:00", "21:00:00"],
  end_day: [null, SUN, MON],
  location: ["Main Street", "Park Lane", null],
  arrives_at: [null, "North Station", "South Station"],
  goes_to: [null, "stay", "home"],
  url: [null, "https://example.com/a", "https://example.com/b"],
  phone: ["555 0100", null, "555 0101"],
  confirmation: [null, "SK-1", "SK-2"],
  entry: [null, "QR code", "At the door"],
  // Only two things it can be, so the other phone can only undo it.
  entry_ready: [false, true, false],
  cancel_day: [null, FRI, SAT],
  cancel_time: ["12:00:00", "18:00:00", null],
  notes: ["Table", "Table 9", "By the fire"],
  travel_mode: [null, "walk", "drive"],
  travel_minutes: [null, 10, 25],
  spare_minutes: [15, 30, 0],
  leave_at: [null, "17:00:00", "17:10:00"],
  goers: [null, [KIM], [KIM, ALEX]],
  place_at: [at("evening"), at("lunch"), at("dinner")],
  skipped_from: [null, "planned", "booked"],
  on_shelf: [true, false, true],
};

/** The rest of a plan, and why no Undo has to look at it. */
const OTHERS: Record<Exclude<keyof Activity, keyof PlanFields>, string> = {
  id: "never changes",
  space_id: "never changes",
  trip_id: "never changes",
  created_at: "never changes",
  cost: "no screen changes it",
  lat: "worked out from the address",
  lon: "worked out from the address",
  located_as: "worked out from the address",
};

describe("Undo, field by field", () => {
  const all = Object.entries(FIELDS);

  it("leaves out no field that a plan has", () => {
    expect(Object.keys({ ...FIELDS, ...OTHERS }).sort()).toEqual(
      Object.keys(skating()).sort(),
    );
  });

  it.each(all)("puts back %s", async (field, [was, is]) => {
    const [row] = saved(skating({ [field]: is }));
    const change = { id: SKATING, was: { [field]: was }, is: { [field]: is } };
    expect(await undo([change])).toEqual({ stays: null });
    expect(row[field as keyof PlanFields]).toEqual(was);
  });

  it.each(all)("leaves %s as the other phone has it", async (field, values) => {
    const [was, is, theirs] = values;
    const [row] = saved(skating({ [field]: theirs }));
    const change = { id: SKATING, was: { [field]: was }, is: { [field]: is } };
    const { stays } = await undo([change]);
    expect(row[field as keyof PlanFields]).toEqual(theirs);
    // Chosen as it was before: there is nothing left to undo.
    if (theirs === was) expect(stays).toBeNull();
    else expect(stays).toContain("has changed since");
  });
});

describe("Undo of where a plan was put", () => {
  it("leaves the part of the day the other phone chose", async () => {
    // TST-7 run 8, finding 22.
    const [row] = saved(skating({ place_at: at("evening") }));
    const part = (key: LooseTime) => ({ to: "part", day: SAT, at: at(key) });
    const mine = await place(SKATING, part("lunch"));
    expect(row.place_at).toBe(at("lunch"));
    await place(SKATING, part("dinner"));
    expect(await undo(mine.undo)).toEqual({ stays: STAYS });
    expect(row.place_at).toBe(at("dinner"));
  });

  it("puts back what it was when nobody else touched it", async () => {
    const was = { start_time: "17:30:00", end_time: "19:00:00" };
    const [row] = saved(skating(was));
    const mine = await place(SKATING, {
      to: "part",
      day: SUN,
      at: at("morning"),
    });
    expect(row).toMatchObject({ day: SUN, start_time: null, end_time: null });
    row.notes = "Bring gloves";
    expect(await undo(mine.undo)).toEqual({ stays: null });
    expect(row).toMatchObject({
      ...was,
      day: SAT,
      place_at: null,
      notes: "Bring gloves",
    });
  });

  it("leaves an idea on its day once somebody gave it a time", async () => {
    const [row] = saved(skating({ status: "idea", on_shelf: true }));
    const mine = await place(SKATING, { to: "day", day: SUN });
    expect(row).toMatchObject({ on_shelf: false, status: "planned" });
    await place(SKATING, { to: "time", day: MON, at: 600 });
    expect(await undo(mine.undo)).toEqual({ stays: STAYS });
    expect(row).toMatchObject({ day: MON, on_shelf: false });
  });

  it("brings a plan back from the ideas, unless they placed it", async () => {
    const was = { start_time: "17:30:00", status: "booked" } as const;
    const [row] = saved(skating(was));
    const mine = await place(SKATING, { to: "shelf" });
    expect(row).toMatchObject({ on_shelf: true, start_time: null });
    const { undo: before } = mine;
    await undo(before);
    expect(row).toMatchObject({ ...was, on_shelf: false });
    await place(SKATING, { to: "shelf" });
    await place(SKATING, { to: "day", day: SUN });
    expect(await undo(before)).toEqual({ stays: STAYS });
    expect(row).toMatchObject({ day: SUN, on_shelf: false });
  });

  it("says nothing of plans that only made room", async () => {
    const order = { trip_id: TRIP_ID, space_id: SPACE };
    const [row, one, two] = saved(
      skating({ status: "idea", on_shelf: true }),
      plan({ title: "One", id: ONE, place_at: 780, ...order }),
      plan({ title: "Two", id: TWO, place_at: 781, ...order }),
    );
    const mine = await place(SKATING, {
      to: "beside",
      plan: TWO,
      side: "before",
    });
    expect([one.place_at, two.place_at]).not.toEqual([780, 781]);
    // The other phone gives one of them a part of the day meanwhile.
    two.place_at = at("evening");
    expect(await undo(mine.undo)).toEqual({ stays: null });
    expect([one.place_at, two.place_at]).toEqual([780, at("evening")]);
    expect(row).toMatchObject({ on_shelf: true, status: "idea" });
  });
});

describe("Undo of a typed check-out", () => {
  const typed = {
    title: "Check out",
    category: "lodging",
    status: "planned",
    travel_mode: null,
    day: MON,
    start_time: "10:00",
    end_time: null,
    end_day: null,
    place_at: null,
    notes: "Ask for a late one",
  } as const;
  const stay = (fields: Partial<Activity> = {}) =>
    saved(lodge({ id: LODGE, trip_id: TRIP_ID, notes: "Spa", ...fields }))[0];
  const type = async () =>
    (await import("./insert-plan")).insertPlan(
      "key",
      { id: TRIP_ID, space_id: SPACE, end_date: MON },
      typed,
    );
  const takeBack = async (did: unknown) =>
    (await import("@/features/add-plan/actions")).takeBack(
      "key",
      TRIP_ID,
      did as never,
    );

  it("puts the hour back, and leaves what they wrote meanwhile", async () => {
    const row = stay();
    const did = await type();
    expect(row).toMatchObject({
      end_time: "10:00",
      notes: "Spa\nAsk for a late one",
    });
    row.notes = "Spa\nAsk for a late one\nBring robes";
    expect(await takeBack(did)).toEqual({ stays: null });
    expect(row).toMatchObject({ end_time: "11:00", notes: "Spa\nBring robes" });
  });

  it("leaves the hour they chose since, and says so", async () => {
    const row = stay();
    const did = await type();
    row.end_time = "12:00:00";
    const { stays } = await takeBack(did);
    expect(stays).toContain("has changed since, so that part stays");
    expect(row).toMatchObject({ end_time: "12:00:00", notes: "Spa" });
  });
});

describe("Undo of a time the app suggested", () => {
  const from = {
    day: SAT,
    start_time: "17:30",
    end_time: null,
    leave_at: null,
  };
  const to = { ...from, start_time: "18:00" };

  it("puts the time back, or says why it stays", async () => {
    const { setPlanTimes, undoPlanTimes } = await import("./check-actions");
    const [row] = saved(skating(from));
    await setPlanTimes("key", SKATING, from, to);
    expect(row.start_time).toBe("18:00");
    const back = () => undoPlanTimes("key", SKATING, from, to);
    expect(await back()).toEqual({ stays: null });
    expect(row.start_time).toBe("17:30");
    row.start_time = "19:00";
    expect(await back()).toEqual({
      stays: "That plan has changed since, so it stays as it is now",
    });
    expect(row.start_time).toBe("19:00");
  });
});
