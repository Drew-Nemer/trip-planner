import { beforeEach, describe, expect, it, vi } from "vitest";
import { type Asked, fakeApi } from "./fake-api";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  refresh: () => {},
  cacheLife: () => {},
  cacheTag: () => {},
}));
vi.mock("next/server", () => ({ after: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`to ${to}`);
  },
  notFound: () => {
    throw new Error("not found");
  },
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
  headers: async () => new Headers(),
}));
vi.mock("@/features/travel/locate-trip", () => ({
  locateTrip: async () => {},
}));

const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [TRIP, SPACE, DINNER, LUNCH, COAT, LOOK, BAG] = [1, 2, 3, 4, 5, 6, 7].map(
  uuid,
);
const trip = {
  id: TRIP,
  space_id: SPACE,
  start_date: "2027-01-01",
  end_date: "2027-01-03",
  repacking_since: null,
};
const plan = {
  id: DINNER,
  trip_id: TRIP,
  space_id: SPACE,
  title: "Dinner",
  category: "food",
  status: "planned",
  day: "2027-01-02",
  start_time: "19:30:00",
  end_time: null,
  end_day: null,
  location: null,
  url: null,
  phone: null,
  confirmation: null,
  cost: null,
  notes: "Window",
  lat: null,
  lon: null,
  located_as: null,
  travel_mode: null,
  travel_minutes: null,
  leave_at: null,
  spare_minutes: null,
  entry: null,
  entry_ready: false,
  goers: null,
  on_shelf: false,
  place_at: null,
  arrives_at: null,
  goes_to: null,
  skipped_from: null,
  cancel_day: null,
  cancel_time: null,
  created_at: "2026-12-28T00:00:00Z",
};
const broken = new Error("no room");
const writes = (asked: Asked[]) =>
  asked.filter(({ did }) => !did.startsWith("GET"));
const rows =
  (over: Record<string, unknown> = {}) =>
  (asked: Asked) =>
    asked.did in over
      ? over[asked.did]
      : asked.did === "GET trips"
        ? [trip]
        : asked.did.endsWith("activities")
          ? [plan]
          : [];

beforeEach(() => void vi.resetModules());

describe("a changed plan", () => {
  it("writes that plan alone, and only what was changed", async () => {
    const asked = fakeApi(rows());
    const { changePlan } = await import("@/features/itinerary/change-actions");
    expect(
      await changePlan("key", DINNER, { start_time: "20:00" }),
    ).toMatchObject({
      ok: true,
      before: [{ id: DINNER, was: { start_time: "19:30:00" } }],
    });
    const [write, ...more] = writes(asked);
    expect(more).toEqual([]);
    expect([write.did, write.where.toString(), write.body]).toEqual([
      "PATCH activities",
      `id=eq.${DINNER}`,
      { start_time: "20:00" },
    ]);
  });
});

describe("Undo of a deleted plan", () => {
  it("puts it back with its outfits, and says so when it can't", async () => {
    const { space_id: _, ...gone } = plan;
    const removed = { plan: gone, outfits: [LOOK] } as never;
    const asked = fakeApi(rows({ "GET outfits": [{ id: LOOK }] }));
    const { restorePlan } = await import("@/features/itinerary/actions");
    await restorePlan("key", removed);
    expect(writes(asked).map(({ did }) => did)).toEqual([
      "POST activities",
      "POST outfit_activities",
    ]);
    expect(writes(asked)[0].body).toMatchObject({
      id: DINNER,
      notes: "Window",
      trip_id: TRIP,
    });
    fakeApi(rows({ "POST activities": broken }));
    await expect(restorePlan("key", removed)).rejects.toThrow("no room");
  });
});

describe("Undo of a deleted thing", () => {
  it("puts it back in the looks it was part of", async () => {
    const asked = fakeApi(rows());
    const { bringBack } = await import("@/features/packing/actions");
    await bringBack("key", {
      item: { id: COAT },
      looks: [{ outfit_id: LOOK, packing_item_id: COAT }],
    } as never);
    expect(writes(asked).map(({ did }) => did)).toEqual([
      "POST packing_items",
      "POST outfit_items",
    ]);
  });
});

describe("check out at 11", () => {
  it("only looks at stays of this trip", async () => {
    const asked = fakeApi(
      rows({ "GET activities": [{ id: LUNCH, end_time: null }] }),
    );
    const { insertPlan } = await import("@/features/itinerary/insert-plan");
    const typed = {
      title: "Check out",
      category: "lodging",
      status: "planned",
      travel_mode: null,
      day: "2027-01-03",
      start_time: "11:00",
      end_time: null,
      end_day: null,
      place_at: null,
    } as const;
    expect(await insertPlan("key", trip, typed)).toEqual({
      did: "check-out",
      id: LUNCH,
      was: null,
    });
    expect(asked[0].where.get("trip_id")).toBe(`eq.${TRIP}`);
    expect(asked[1].where.toString()).toBe(`id=eq.${LUNCH}`);
  });
});

describe("what a phone kept without signal", () => {
  const now = Date.parse("2027-01-02T12:00:00Z");
  const post = (body: unknown) =>
    new Request("http://app.test", {
      method: "POST",
      body: JSON.stringify(body),
    });
  const params = { params: Promise.resolve({ spaceKey: "key" }) };

  it("never overwrites a newer tick", async () => {
    const asked = fakeApi(rows());
    const { saveTicks } = await import("@/features/offline/save-ticks");
    await saveTicks(
      "key",
      {
        sentAt: now,
        ticks: [{ itemId: COAT, leg: "out", packed: true, at: now - 60_000 }],
      },
      now,
    );
    expect(asked[0].where.get("or")).toBe(
      '(packed_at.is.null,packed_at.lte."2027-01-02T11:59:00.000Z")',
    );
    expect(asked[0].where.get("id")).toBe(`in.(${COAT})`);
  });
  it("moves a thing only from where that phone had it", async () => {
    const asked = fakeApi(
      rows({
        "GET bags": [{ id: BAG, name: "Tote" }],
        "GET trip_bags": [{ trip_id: TRIP, bag_id: BAG }],
      }),
    );
    const { saveBags } = await import("@/features/packing/save-bags");
    await saveBags("key", {
      sentAt: now,
      kept: [
        {
          at: now,
          value: {
            tripId: TRIP,
            itemId: COAT,
            bagId: BAG,
            pocket: null,
            from: [null],
          },
        },
      ],
    });
    expect(writes(asked)[0].where.get("or")).toBe("(bag_id.is.null)");
  });
  it("gives a thing its name only if nobody else called it something since", async () => {
    const coat = {
      id: COAT,
      name: "White faux fur coat",
      category: "clothing",
      slot: null,
      look: null,
      details: {},
    };
    const { saveNames } = await import("@/features/packing/save-names");
    const sent = async (name: string) => {
      const asked = fakeApi(rows({ "GET packing_items": [{ ...coat, name }] }));
      const from = ["White faux fur coat", "Fluffy"];
      const value = { itemId: COAT, name: "The fluffy one", from };
      await saveNames("key", { sentAt: now, kept: [{ at: now, value }] });
      return writes(asked);
    };
    const [write] = await sent("White faux fur coat");
    expect(write.body).toMatchObject({
      name: "The fluffy one",
      look: { is: "White faux fur coat" },
    });
    expect(write.where.get("name")).toBe("eq.White faux fur coat");
    expect(await sent("Fluffy")).toHaveLength(1);
    expect(await sent("Ski coat")).toEqual([]);
    // It arrived already, and only the answer was lost.
    expect(await sent("The fluffy one")).toEqual([]);
  });
  it.each([
    [
      "ticks",
      () => import("@/app/s/[spaceKey]/ticks/route"),
      {
        sentAt: now,
        ticks: [{ itemId: COAT, leg: "out", packed: true, at: now }],
      },
    ],
    [
      "taps",
      () => import("@/app/s/[spaceKey]/leaving/route"),
      {
        sentAt: now,
        kept: [
          {
            at: now,
            value: {
              tripId: TRIP,
              day: "2027-01-03",
              kind: "home",
              itemId: COAT,
              as: "in",
            },
          },
        ],
      },
    ],
    [
      "bags",
      () => import("@/app/s/[spaceKey]/bags/route"),
      {
        sentAt: now,
        kept: [
          {
            at: now,
            value: {
              tripId: TRIP,
              itemId: COAT,
              bagId: null,
              pocket: null,
              from: [BAG],
            },
          },
        ],
      },
    ],
    [
      "names",
      () => import("@/app/s/[spaceKey]/names/route"),
      {
        sentAt: now,
        kept: [
          {
            at: now,
            value: { itemId: COAT, name: "Fluffy", from: ["Coat"] },
          },
        ],
      },
    ],
  ])("is never answered as saved when the database refused: %s", async (_, load, message) => {
    const coat = { id: COAT, name: "Coat", category: "clothing" };
    fakeApi(
      rows({ "GET packing_items": [coat], "PATCH packing_items": broken }),
    );
    const { POST } = await load();
    await expect(POST(post(message), params)).rejects.toThrow("no room");
    expect((await POST(post({ sentAt: 1 }), params)).status).toBe(400);
  });
});

describe("telling", () => {
  it("keeps nothing when one thing can't be done, and undoes the last first", async () => {
    const asked = fakeApi(rows({ "POST todos": [{ id: LUNCH }] }));
    const { doAll, undoAll } = await import("@/features/telling/carry-out");
    const on = { spaceKey: "key", tripId: TRIP };
    const todo = { do: "todo", title: "Ice", due: null } as const;
    const change = (day: string) =>
      ({ do: "change", id: DINNER, change: { day } }) as const;
    await expect(doAll(on, [todo, change("2027-02-20")])).rejects.toThrow(
      "part of this trip",
    );
    expect(writes(asked).map(({ did }) => did)).toEqual([
      "POST todos",
      "DELETE todos",
    ]);
    asked.length = 0;
    const { done } = await doAll(on, [change("2027-01-03"), todo]);
    await undoAll(on, done);
    expect(writes(asked).map(({ did, body }) => [did, body])).toMatchObject([
      ["PATCH activities", { day: "2027-01-03" }],
      ["POST todos", {}],
      ["DELETE todos", null],
      ["PATCH activities", { day: "2027-01-02" }],
    ]);
  });
});

describe("a deleted trip", () => {
  it("is copied before it goes", async () => {
    const asked = fakeApi(rows());
    const { deleteTrip } = await import("@/features/trips/actions");
    await expect(deleteTrip("key", TRIP)).rejects.toThrow("to /s/key");
    expect(writes(asked).map(({ did }) => did)).toEqual([
      "POST rpc/take_snapshot",
      "DELETE trips",
    ]);
  });
  it("does not look back when the database refused it", async () => {
    const copy = {
      format: "tripkit-household",
      version: 1,
      space: {},
      tables: { trips: [trip] },
    };
    fakeApi(
      rows({
        "POST rpc/export_space": { ...copy, tables: {} },
        "GET space_snapshots": [
          {
            id: LOOK,
            taken_at: "2026-12-30T00:00:00Z",
            trips: [{ ...trip, name: "Vermont" }],
            data: copy,
          },
        ],
        "POST rpc/add_from_copy": broken,
      }),
    );
    const { bringTripBack } = await import("@/features/copies/actions");
    await expect(bringTripBack("key", TRIP)).rejects.toThrow("no room");
  });
});

describe("two people editing at once", () => {
  it.each([
    [
      "trip",
      async (form: FormData) =>
        (await import("@/features/trips/actions")).updateTrip(
          "key",
          TRIP,
          form,
        ),
      "PATCH trips",
      { name: "Stowe", start_date: "2027-01-01", end_date: "2027-01-03" },
      "name",
    ],
    [
      "thing to pack",
      async (form: FormData) =>
        (await import("@/features/packing/actions")).updatePackingItem(
          "key",
          COAT,
          form,
        ),
      "PATCH packing_items",
      {
        name: "Coat",
        quantity: "1",
        category: "clothing",
        person_id: "",
        bag_id: "",
      },
      "name",
    ],
  ])("write only what each changed: %s", async (_, save, did, fields, changed) => {
    const asked = fakeApi(
      rows({
        "GET packing_items": [
          { trip_id: TRIP, space_id: SPACE, category: "clothing", details: {} },
        ],
        "PATCH trips": [trip],
      }),
    );
    const form = new FormData();
    for (const [name, value] of Object.entries(fields)) form.set(name, value);
    form.set("_changed", changed);
    expect(await save(form)).toMatchObject({ ok: true });
    const { details: _d, ...sent } = asked.find((one) => one.did === did)
      ?.body as Record<string, unknown>;
    expect(Object.keys(sent)).toEqual([changed]);
  });
});

describe("what is sent twice because its answer got lost", () => {
  const AS = uuid(20);
  const taken = Object.assign(new Error("duplicate key"), { code: "23505" });
  const cocoa = {
    title: "Hot chocolate",
    category: "food",
    status: "planned",
    travel_mode: null,
    goes_to: null,
    location: null,
    point: null,
    day: "2027-01-02",
    start_time: "17:00",
    end_time: null,
    end_day: null,
    place_at: null,
    beside: null,
    notes: null,
  } as const;
  /** The id is there already, on a plan at this time. */
  const thereAt = (start_time: string) =>
    fakeApi((asked) => {
      if (asked.did === "GET activities") {
        return [{ ...cocoa, id: AS, start_time }];
      }
      if (asked.did !== "POST activities") return rows()(asked);
      return (asked.body as { id?: string }).id === AS
        ? taken
        : [{ id: LUNCH }];
    });

  it("stays one plan", async () => {
    const { addPlan } = await import("@/features/add-plan/actions");
    const asked = thereAt("17:00:00");
    expect(await addPlan("key", TRIP, cocoa, AS)).toEqual({
      did: "added",
      ids: [AS],
    });
    expect(writes(asked)).toHaveLength(1);
  });

  it("is a new plan when the first was moved meanwhile", async () => {
    const { addPlan } = await import("@/features/add-plan/actions");
    const asked = thereAt("20:00:00");
    expect(await addPlan("key", TRIP, cocoa, AS)).toEqual({
      did: "added",
      ids: [LUNCH],
    });
    expect(writes(asked)).toHaveLength(2);
  });

  it("stays one booking, and Undo still takes it back", async () => {
    const { addReadPlans } = await import("@/features/confirmations/actions");
    const { goes_to: _g, travel_mode: _t, point: _p, ...booking } = cocoa;
    const read = {
      ...booking,
      confirmation: null,
      phone: null,
      url: null,
      entry: null,
      entry_ready: false,
      cancel_day: null,
      cancel_time: null,
      as: AS,
    };
    const asked = thereAt("17:00:00");
    expect(await addReadPlans("key", TRIP, [read])).toEqual({
      added: [AS],
      filled: [],
      before: [],
    });
    expect(writes(asked)).toEqual([]);
  });

  it("stays one to-do", async () => {
    const { addTodo } = await import("@/features/todos/actions");
    const asked = fakeApi(rows({ "POST todos": taken }));
    expect(await addTodo("key", TRIP, "Buy socks", null, AS)).toBe(AS);
    expect(writes(asked)).toHaveLength(1);
  });

  it("stays one look, worn for its plan once", async () => {
    const { addOutfit } = await import("@/features/outfits/actions");
    const asked = fakeApi(rows({ "POST outfits": taken }));
    expect(await addOutfit("key", TRIP, DINNER, null, "", AS)).toBe(AS);
    expect(writes(asked)).toHaveLength(1);
  });

  it("lets everything else through when a plan was taken off already", async () => {
    const { carryOut } = await import("@/features/telling/actions");
    const asked = fakeApi(rows({ "GET activities": [], "POST todos": taken }));
    const deeds = [
      { do: "drop", id: DINNER },
      { do: "todo", title: "Buy socks", due: null, as: AS },
    ] as const;
    expect(await carryOut("key", TRIP, [...deeds])).toMatchObject({
      ok: true,
      done: [
        { do: "drop", was: null },
        { do: "todo", was: AS },
      ],
    });
    expect(writes(asked)).toHaveLength(1);
  });
});
