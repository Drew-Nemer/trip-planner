import { beforeEach, describe, expect, it, vi } from "vitest";
import { type Asked, fakeApi } from "./fake-api";
import { GONE } from "./gone";
import { SENT_AS } from "./sent-as";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  refresh: () => {},
  io: async () => {},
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
const [TRIP, SPACE, DINNER, LUNCH, COAT, LOOK, BAG, PERSON] = [
  1, 2, 3, 4, 5, 6, 7, 8,
].map(uuid);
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
      `id=eq.${DINNER}&select=id`,
      { start_time: "20:00" },
    ]);
  });
});

describe("a plan's note that two people change at once", () => {
  const theirs = "Window\nAsk for the pasta";
  const mine = "Window\nBring cash";
  const both = "Window\nAsk for the pasta\nBring cash";

  /**
   * A row that changes only when the save's conditions fit it, like in the
   * database. `meanwhile` is written between the first reading and the save.
   */
  const noteIs = (notes: string | null, meanwhile?: string) => {
    const row = { ...plan, notes };
    let late = meanwhile;
    const asked = fakeApi((one) => {
      if (one.did !== "PATCH activities") {
        return one.did === "GET activities" ? [{ ...row }] : rows()(one);
      }
      if (late) row.notes = late;
      late = undefined;
      const only = one.where.get("notes");
      if (only && only !== (row.notes ? `eq.${row.notes}` : "is.null")) {
        return [];
      }
      return [Object.assign(row, one.body)];
    });
    return { asked, row };
  };
  const change = async (notes: string, was?: string) =>
    (await import("@/features/itinerary/change-actions")).changePlan(
      "key",
      DINNER,
      { notes },
      undefined,
      was,
    );

  it("holds what both wrote, and Undo leaves the other's", async () => {
    const { row } = noteIs(theirs);
    expect(await change(mine, "Window")).toEqual({
      ok: true,
      before: [{ id: DINNER, was: { notes: theirs }, is: { notes: both } }],
      ended: [],
      note: both,
    });
    expect(row.notes).toBe(both);
  });

  const undo = async (changes: unknown[]) =>
    (await import("@/features/itinerary/change-actions")).putBackPlans(
      "key",
      changes as never,
    );
  const kept = async (notes: string, was: string) => {
    const did = await change(notes, was);
    if (!did.ok) throw new Error(did.error);
    return did.before;
  };

  it("loses only their own words in Undo, whenever the other wrote", async () => {
    // TST-7 run 6, finding 18: two saves with the other's in between.
    const { row } = noteIs("Bring the robe");
    const mine = "Bring the robe\nFrom the app";
    const first = await kept(mine, "Bring the robe");
    await kept("Bring the robe\nFrom Safari", "Bring the robe");
    const second = await kept(`${mine}\nagain`, mine);
    expect(row.notes).toBe("Bring the robe\nFrom the app\nFrom Safari\nagain");
    const changes = [...first, ...second];
    expect(await undo(changes)).toEqual({ stays: null });
    expect(row.notes).toBe("Bring the robe\nFrom Safari");
    // The answer got lost, and Undo is tapped once more.
    await undo(changes);
    expect(row.notes).toBe("Bring the robe\nFrom Safari");
  });

  it("keeps what is written just while it is undone", async () => {
    const { row } = noteIs(mine, `${mine}\nAsk for the pasta`);
    const before = [
      { id: DINNER, was: { notes: "Window" }, is: { notes: mine } },
    ];
    expect(await undo(before)).toEqual({ stays: null });
    expect(row.notes).toBe(theirs);
  });

  it("stays, and says so, when Undo can't tell their words apart", async () => {
    const { row } = noteIs("Table 4, by the fire");
    const before = [
      { id: DINNER, was: { notes: "Table" }, is: { notes: "Table 9" } },
    ];
    expect(await undo(before)).toEqual({
      stays: "The note of Dinner has changed since, so it stays as it is now",
    });
    expect(row.notes).toBe("Table 4, by the fire");
  });

  it("holds both when they save in the same moment", async () => {
    const { row } = noteIs("Window", theirs);
    expect(await change(mine, "Window")).toMatchObject({ note: both });
    expect(row.notes).toBe(both);
    const first = noteIs(null, "Ask for the pasta");
    await change("Bring cash", "");
    expect(first.row.notes).toBe("Ask for the pasta\nBring cash");
  });

  it("is what was typed when nobody else wrote in it", async () => {
    const { row, asked } = noteIs("Window");
    expect(await change(mine, "Window")).toEqual({
      ok: true,
      before: [{ id: DINNER, was: { notes: "Window" }, is: { notes: mine } }],
      ended: [],
    });
    expect(row.notes).toBe(mine);
    expect(writes(asked)).toHaveLength(1);
  });

  it("is saved as before when a phone doesn't say what it was", async () => {
    const { row } = noteIs(theirs);
    expect(await change(mine)).toMatchObject({ ok: true });
    expect(row.notes).toBe(mine);
  });

  it("is refused when both together are too long for it", async () => {
    const { row } = noteIs(`Window ${"a ".repeat(900)}`);
    expect(await change(`Window ${"b ".repeat(900)}`, "Window")).toMatchObject({
      ok: false,
      error: expect.stringContaining("too long"),
    });
    expect(row.notes).toContain("a a a");
  });
});

describe("a person that two people rename", () => {
  const rename = async (was?: string) =>
    (await import("@/features/profile/actions")).renamePerson(
      "key",
      PERSON,
      "Kimberly",
      was,
    );
  const named = (now: string[]) =>
    fakeApi((one) => {
      const isIt = [null, `eq.${now[0]}`].includes(one.where.get("name"));
      if (one.did === "PATCH people" && now.length > 0 && isIt) {
        now[0] = (one.body as { name: string }).name;
        return [{ name: now[0] }];
      }
      return one.did === "GET people" ? now.map((name) => ({ name })) : [];
    });

  it("keeps the name that came first, and says which it is", async () => {
    const now = ["Kimmy"];
    named(now);
    expect(await rename("Kim")).toBe("Kimmy");
    expect(now).toEqual(["Kimmy"]);
    expect(await rename("Kimmy")).toBe("Kimberly");
    expect(now).toEqual(["Kimberly"]);
  });

  it("says when they were taken out, and hears an app from before", async () => {
    named([]);
    expect(await rename("Kim")).toBeNull();
    const now = ["Kimmy"];
    named(now);
    expect(await rename()).toBe("Kimberly");
  });
});

const noLooks = { "GET outfit_activities": [] };
/** "We're here", as the database gives it. */
const there = {
  leave_on: "2027-01-02",
  step: "here",
  created_at: "2027-01-02T23:41:07.123456+00:00",
};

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

  it("knows again that they are there, and takes one from before", async () => {
    const { space_id: _, ...gone } = plan;
    const { removePlan, restorePlan } = await import(
      "@/features/itinerary/actions"
    );
    fakeApi(rows({ ...noLooks, "GET leaving_ticks": [there] }));
    const removed = await removePlan("key", DINNER);
    const asked = fakeApi(rows());
    await restorePlan("key", removed);
    expect(writes(asked).map(({ did }) => did)).toEqual([
      "POST activities",
      "POST leaving_ticks",
    ]);
    expect(writes(asked)[1].body).toEqual([
      { ...there, plan_id: DINNER, trip_id: TRIP, space_id: SPACE },
    ]);
    const before = fakeApi(rows());
    await restorePlan("key", { plan: gone, outfits: [] } as never);
    expect(writes(before).map(({ did }) => did)).toEqual(["POST activities"]);
  });
});

describe("a deleted plan", () => {
  const { space_id: _, ...gone } = plan;
  const looks = { "GET outfit_activities": [{ outfit_id: LOOK }] };

  it("is written down with its outfits before it is deleted", async () => {
    const asked = fakeApi(rows(looks));
    const { removePlan } = await import("@/features/itinerary/actions");
    expect(await removePlan("key", DINNER)).toEqual({
      plan: gone,
      outfits: [LOOK],
      said: [],
    });
    expect(writes(asked).map(({ did }) => did)).toEqual([
      "POST deleted_plans",
      "DELETE activities",
    ]);
    expect(writes(asked)[0].body).toEqual({
      id: DINNER,
      space_id: SPACE,
      trip_id: TRIP,
      plan: gone,
      outfits: [LOOK],
      deleted_at: "now",
    });
  });

  it("is written down with what was said about it, and gets it back", async () => {
    const asked = fakeApi(rows({ "GET leaving_ticks": [there] }));
    const { removePlan, bringBackPlan } = await import(
      "@/features/itinerary/actions"
    );
    await removePlan("key", DINNER);
    const kept = writes(asked)[0].body as { plan: object };
    expect(kept.plan).toEqual({ ...gone, said: [there] });
    const back = fakeApi(
      rows({ "GET deleted_plans": [{ plan: kept.plan, outfits: [] }] }),
    );
    await bringBackPlan("key", DINNER);
    expect(writes(back).map(({ did }) => did)).toEqual([
      "POST activities",
      "POST leaving_ticks",
    ]);
    expect(writes(back)[0].body).not.toHaveProperty("said");
  });

  it("is deleted all the same when it can't be written down", async () => {
    const said = vi.spyOn(console, "error").mockImplementation(() => {});
    const asked = fakeApi(rows({ "POST deleted_plans": broken }));
    const { removePlan } = await import("@/features/itinerary/actions");
    expect(await removePlan("key", DINNER)).toMatchObject({ plan: gone });
    expect(writes(asked).at(-1)?.did).toBe("DELETE activities");
    expect(said).toHaveBeenCalledOnce();
    said.mockRestore();
  });

  it("isn't written down when it had only just been added", async () => {
    const asked = fakeApi(rows());
    const { deleteActivity } = await import("@/features/itinerary/actions");
    await deleteActivity("key", DINNER);
    expect(writes(asked).map(({ did }) => did)).toEqual(["DELETE activities"]);
  });

  it("comes back from the end of its day with its outfits", async () => {
    const asked = fakeApi(
      rows({
        "GET deleted_plans": [{ plan: gone, outfits: [LOOK] }],
        "GET outfits": [{ id: LOOK }],
      }),
    );
    const { bringBackPlan } = await import("@/features/itinerary/actions");
    await bringBackPlan("key", DINNER);
    expect(writes(asked).map(({ did }) => did)).toEqual([
      "POST activities",
      "POST outfit_activities",
    ]);
    expect(writes(asked)[0].body).toMatchObject({
      id: DINNER,
      notes: "Window",
    });
  });

  it("shows on its day, unless it is back or was only an idea", async () => {
    const line = {
      id: LUNCH,
      title: "Lunch",
      day: "2027-01-02",
      start_time: null,
      place_at: 540,
      on_shelf: false,
    };
    const asked = fakeApi(
      rows({
        "GET deleted_plans": [
          line,
          { ...line, id: DINNER },
          { ...line, id: COAT, on_shelf: true },
        ],
      }),
    );
    const { listDeletedPlans } = await import(
      "@/features/itinerary/deleted-plans"
    );
    expect([...(await listDeletedPlans("key", TRIP))]).toEqual([
      [
        "2027-01-02",
        [{ id: LUNCH, title: "Lunch", start_time: null, part: "Morning" }],
      ],
    ]);
    const since = asked[0].where.get("deleted_at")?.replace("gte.", "") ?? "";
    const days = (Date.now() - Date.parse(since)) / 86_400_000;
    expect(Math.round(days)).toBe(30);
  });

  it("leaves the days as they are when the list can't be read", async () => {
    const said = vi.spyOn(console, "error").mockImplementation(() => {});
    fakeApi(rows({ "GET deleted_plans": broken }));
    const { listDeletedPlans } = await import(
      "@/features/itinerary/deleted-plans"
    );
    expect((await listDeletedPlans("key", TRIP)).size).toBe(0);
    said.mockRestore();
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
    const asked = fakeApi(rows({ "GET activities": [{ ...plan, id: LUNCH }] }));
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
      before: [
        { id: LUNCH, was: { end_time: null }, is: { end_time: "11:00" } },
      ],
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
    const dinner = { ...plan };
    const others = rows({ "POST todos": [{ id: LUNCH }] });
    const asked = fakeApi((one) => {
      if (!one.did.endsWith(" activities")) return others(one);
      if (one.did === "PATCH activities") Object.assign(dinner, one.body);
      return [{ ...dinner }];
    });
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
    expect(await undoAll(on, done)).toEqual({ stays: null });
    expect(writes(asked).map(({ did, body }) => [did, body])).toMatchObject([
      ["PATCH activities", { day: "2027-01-03" }],
      ["POST todos", {}],
      ["DELETE todos", null],
      ["PATCH activities", { day: "2027-01-02" }],
    ]);
    // Someone moved it since, so it stays there and that is said.
    dinner.day = "2027-01-01";
    expect(await undoAll(on, done)).toEqual({
      stays: "Dinner has changed since, so it stays as it is now",
    });
    expect(dinner.day).toBe("2027-01-01");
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
  it("stays when no copy of it could be kept", async () => {
    const said = vi.spyOn(console, "error").mockImplementation(() => {});
    const asked = fakeApi(rows({ "POST rpc/take_snapshot": broken }));
    const { deleteTrip } = await import("@/features/trips/actions");
    expect(await deleteTrip("key", TRIP)).toMatchObject({
      ok: false,
      error: expect.stringContaining("still here"),
    });
    expect(writes(asked).map(({ did }) => did)).toEqual([
      "POST rpc/take_snapshot",
    ]);
    said.mockRestore();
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

describe("Undo after somebody else changed it", () => {
  const stop = { id: LUNCH, trip_id: TRIP, place: "Oslo" };
  const days = { start_date: "2027-01-01", end_date: "2027-01-05" };
  const longer = {
    was: { start_date: "2027-01-01", end_date: "2027-01-03" },
    is: days,
  };
  const change = {
    id: LUNCH,
    was: { place: "Oslo", arrive_on: "2027-01-02" },
    is: { place: "Oslo", arrive_on: "2027-01-05" },
  };

  it.each([
    ["puts a stop back", "Oslo", "2027-01-05", "2027-01-02", null],
    ["is done when it was undone", "Oslo", "2027-01-02", "2027-01-02", null],
    [
      "leaves a stop they changed, and says so",
      "Bergen",
      "2027-01-05",
      "2027-01-05",
      "The stop has changed since, so it stays as it is now",
    ],
  ])("%s", async (_, place, arrive_on, then, stays) => {
    const row: Record<string, unknown> = { ...stop, place, arrive_on };
    const asked = fakeApi((one) => {
      if (!one.did.endsWith(" stops")) return [];
      const fits = [...one.where].every(
        ([field, want]) => field === "select" || want === `eq.${row[field]}`,
      );
      if (!fits) return [];
      return [Object.assign(row, one.body)];
    });
    const { undoStop } = await import("@/features/stops/actions");
    expect(await undoStop("key", TRIP, { longer, stop: change })).toEqual({
      stays,
    });
    expect(row).toMatchObject({ place, arrive_on: then });
    const trips = asked.filter(({ did }) => did === "PATCH trips");
    expect(trips).toHaveLength(stays ? 0 : 1);
  });

  it.each([
    ["Low bun\nRed lip", "Low bun", null],
    ["Low bun\nRed lip\nBring pins", "Low bun\nBring pins", null],
    ["Braid", "Braid", expect.stringContaining("has changed since")],
  ])("takes two looks apart, their note being %j", async (now, then, stays) => {
    const row = { id: LOOK, notes: now, choice_count: 2, chosen: null };
    fakeApi((one) => {
      if (one.did === "PATCH outfits") Object.assign(row, one.body);
      return one.did.endsWith(" outfits") ? [{ ...row }] : [];
    });
    const { takeApart } = await import("@/features/outfits/about-actions");
    const gone = { outfit: { ...row, id: COAT }, items: [], plans: [] };
    const choices = { count: 1, chosen: null, pieces: [] };
    const did = await takeApart("key", {
      into: {
        id: LOOK,
        choices,
        notes: "Low bun",
        joined: "Low bun\nRed lip",
      },
      plans: [],
      gone: gone as never,
    });
    expect(did).toEqual({ stays });
    expect(row.notes).toBe(then);
  });
});

describe("a change to what the other phone just deleted", () => {
  const changes: [string, () => Promise<unknown>][] = [
    [
      "a to-do ticked",
      async () =>
        (await import("@/features/todos/actions")).setTodoDone(
          "key",
          COAT,
          true,
        ),
    ],
    [
      "a to-do edited",
      async () =>
        (await import("@/features/todos/actions")).changeTodo("key", COAT, {
          title: "Buy socks",
        }),
    ],
    [
      "tickets marked as ready",
      async () =>
        (await import("@/features/itinerary/actions")).setEntryReady(
          "key",
          DINNER,
          true,
        ),
    ],
    [
      "a look's name",
      async () =>
        (await import("@/features/outfits/about-actions")).nameLook(
          "key",
          LOOK,
          "Après",
        ),
    ],
    [
      "a look given to someone",
      async () =>
        (await import("@/features/outfits/about-actions")).giveLook(
          "key",
          LOOK,
          PERSON,
        ),
    ],
    [
      "how a look is worn",
      async () =>
        (await import("@/features/outfits/actions")).setStyling(
          "key",
          LOOK,
          "Hair up",
        ),
    ],
    [
      "a look locked",
      async () =>
        (await import("@/features/outfits/actions")).setLocked(
          "key",
          LOOK,
          true,
        ),
    ],
    [
      "a look put on a day",
      async () =>
        (await import("@/features/outfits/actions")).placeOutfit(
          "key",
          LOOK,
          "2027-01-02",
          1,
        ),
    ],
    [
      "a pet's thing renamed",
      async () =>
        (await import("@/features/pets/actions")).renamePetThing(
          "key",
          COAT,
          "Leash",
        ),
    ],
    [
      "an idea put on a day",
      async () =>
        (await import("@/features/shelf/actions")).placePlan("key", DINNER, {
          to: "shelf",
        }),
    ],
  ];

  it.each(changes)("is not called saved: %s", async (_, change) => {
    fakeApi(() => []);
    await expect(change()).rejects.toMatchObject({ digest: GONE });
  });

  it("is told apart from a save that failed", async () => {
    fakeApi(() => broken);
    for (const [, change] of changes) {
      await expect(change()).rejects.not.toHaveProperty("digest");
    }
  });
});

describe("a day that runs late", () => {
  const at = (start_time: string) => ({
    day: "2027-01-02",
    start_time,
    end_time: null,
    leave_at: null,
  });
  const moves = [
    { id: DINNER, from: at("19:30:00"), to: at("20:00") },
    { id: LUNCH, from: at("21:00:00"), to: at("21:30") },
  ];
  const long = (clock: string) => (clock.length === 5 ? `${clock}:00` : clock);
  /**
   * Three plans that change only when a save's conditions fit them, like in
   * the database. `fails` says which saves don't get through.
   */
  const evening = (fails: (asked: Asked, nth: number) => boolean) => {
    const day = new Map(
      [
        [DINNER, "19:30:00"],
        [LUNCH, "21:00:00"],
        [COAT, "22:30:00"],
      ].map(([id, start_time]) => [id, { ...plan, id, ...at(start_time) }]),
    );
    let patches = 0;
    fakeApi((asked) => {
      if (!asked.did.endsWith(" activities")) {
        return rows({
          "GET spaces": [{ id: SPACE }],
          "GET trips": [{ ...trip, travel_mode: "drive" }],
        })(asked);
      }
      const wanted = asked.where.get("id")?.replace("eq.", "");
      const start = asked.where.get("start_time")?.replace("eq.", "");
      const found = [...day.values()].filter(
        ({ id, start_time }) =>
          (!wanted || wanted === id) && (!start || long(start) === start_time),
      );
      if (asked.did === "PATCH activities") {
        patches += 1;
        if (fails(asked, patches)) return broken;
        const set = asked.body as Partial<typeof plan>;
        for (const one of found) {
          Object.assign(
            one,
            set,
            set.start_time && { start_time: long(set.start_time) },
          );
        }
      }
      return found.map((one) => ({ ...one }));
    });
    return {
      starts: () =>
        [DINNER, LUNCH].map((id) => day.get(id)?.start_time as string),
      waits: () => day.get(COAT)?.on_shelf,
    };
  };
  const late = () => import("@/features/late/actions");

  it("moves every plan, and the one to skip waits with the ideas", async () => {
    const { starts, waits } = evening(() => false);
    const { moved } = await (await late()).moveLateDay("key", moves, COAT);
    expect(moved).toEqual([DINNER, LUNCH]);
    expect([starts(), waits()]).toEqual([["20:00:00", "21:30:00"], true]);
  });

  it("moves no plan when one of them can't be moved", async () => {
    const { starts, waits } = evening(({ where }) =>
      String(where.get("id")).includes(LUNCH),
    );
    const { moveLateDay } = await late();
    await expect(moveLateDay("key", moves, COAT)).rejects.toThrow("no room");
    expect([starts(), waits()]).toEqual([["19:30:00", "21:00:00"], false]);
  });

  it("moves no plan when the one to skip can't be put aside", async () => {
    const { starts, waits } = evening(({ body }) =>
      Object.hasOwn(body as object, "on_shelf"),
    );
    const { moveLateDay } = await late();
    await expect(moveLateDay("key", moves, COAT)).rejects.toThrow("no room");
    expect([starts(), waits()]).toEqual([["19:30:00", "21:00:00"], false]);
  });

  it("counts what the first tap moved, when its answer got lost", async () => {
    const { starts } = evening(() => false);
    const { moveLateDay } = await late();
    await moveLateDay("key", moves, null);
    expect((await moveLateDay("key", moves, null)).moved).toEqual([
      DINNER,
      LUNCH,
    ]);
    expect(starts()).toEqual(["20:00:00", "21:30:00"]);
  });

  it("goes back in one Undo", async () => {
    const { starts, waits } = evening(() => false);
    const { moveLateDay, undoLateDay } = await late();
    const { left } = await moveLateDay("key", moves, COAT);
    const back = moves.map(({ id, from, to }) => ({ id, from: to, to: from }));
    await undoLateDay("key", back, left?.undo ?? []);
    expect([starts(), waits()]).toEqual([["19:30:00", "21:00:00"], false]);
  });

  it("stays where somebody moved it since, and Undo says so", async () => {
    const { starts, waits } = evening(() => false);
    const { moveLateDay, undoLateDay } = await late();
    const { left } = await moveLateDay("key", moves, COAT);
    const back = moves.map(({ id, from, to }) => ({ id, from: to, to: from }));
    const { setPlanTimes } = await import("@/features/itinerary/check-actions");
    await setPlanTimes("key", LUNCH, at("21:30:00"), at("22:00:00"));
    expect(await undoLateDay("key", back, left?.undo ?? [])).toEqual({
      stays: "What has changed since stays as it is now",
    });
    expect([starts(), waits()]).toEqual([["19:30:00", "22:00:00"], false]);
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

  /** A form as the phone sends it, with the id for what it adds. */
  const sentForm = (fields: Record<string, string>, as = AS) => {
    const form = new FormData();
    for (const [name, value] of Object.entries(fields)) form.set(name, value);
    form.set(SENT_AS, as);
    return form;
  };
  const added = (asked: Asked[]) =>
    writes(asked).map(({ did, body }) => [did, (body as { id: string }).id]);
  const stop = { place: "Stowe", arrive_on: "2027-01-02" };
  const care = { feeding: "", medication: "", vet: "", notes: "" };

  it("stays one stop, and Undo still knows it", async () => {
    const { addStop } = await import("@/features/stops/actions");
    const asked = fakeApi(
      rows({ "POST stops": taken, "GET stops": [{ id: AS }] }),
    );
    expect(await addStop("key", TRIP, sentForm(stop))).toMatchObject({
      ok: true,
      stop: { id: AS },
    });
    expect(added(asked)).toEqual([["POST stops", AS]]);
  });

  it("is a new stop when the first says something else by now", async () => {
    const { addStop } = await import("@/features/stops/actions");
    const asked = fakeApi((one) =>
      one.did === "POST stops" && (one.body as { id: string }).id === AS
        ? taken
        : rows({ "GET stops": [] })(one),
    );
    expect(await addStop("key", TRIP, sentForm(stop))).toMatchObject({
      ok: true,
    });
    const [first, second] = added(asked);
    expect(first).toEqual(["POST stops", AS]);
    expect(second[0]).toBe("POST stops");
    expect(second[1]).not.toBe(AS);
  });

  it("stays one trip with one first stop", async () => {
    const { insertTrip } = await import("@/features/trips/create");
    const asked = fakeApi(
      rows({
        "GET spaces": [{ id: SPACE }],
        "POST trips": taken,
        "GET trips": [{ id: AS }],
      }),
    );
    const { start_date, end_date } = trip;
    const form = { name: "Stowe", place: "Stowe", start_date, end_date };
    for (const _ of ["sent", "sent again"]) {
      expect(await insertTrip("key", sentForm(form))).toEqual({
        trip: { id: AS, start_date, end_date },
      });
    }
    // The stop has the same id both times, and one that is there is left.
    const [first, stop, second, sameStop] = added(asked);
    expect([first, second]).toEqual(Array(2).fill(["POST trips", AS]));
    expect(stop).toEqual(["POST stops", expect.any(String)]);
    expect(sameStop).toEqual(stop);
  });

  it("stays one person", async () => {
    const { addPerson } = await import("@/features/spaces/actions");
    const asked = fakeApi(
      rows({
        "GET spaces": [{ id: SPACE }],
        "POST people": taken,
        "GET people": [{ id: AS, name: "Ann", avatar: null }],
      }),
    );
    expect(await addPerson("key", sentForm({ name: "Ann" }))).toEqual({
      ok: true,
    });
    expect(added(asked)).toEqual([["POST people", AS]]);
  });

  it("stays one bag", async () => {
    const { saveBag } = await import("@/features/packing/actions");
    const asked = fakeApi(
      rows({
        "GET spaces": [{ id: SPACE }],
        "POST bags": taken,
        "GET bags": [{ id: AS }],
      }),
    );
    const form = { name: "Blue bag", kind: "tote", color: "", person_id: "" };
    expect(await saveBag("key", sentForm(form))).toEqual({ ok: true });
    expect(added(asked)).toEqual([["POST bags", AS]]);
  });

  it("stays one bag made with a tap, along on the trip", async () => {
    const { makeBag } = await import("@/features/packing/actions");
    const asked = fakeApi(
      rows({
        "GET spaces": [{ id: SPACE }],
        "POST bags": taken,
        "GET bags": [{ id: AS, name: "Tote", kind: "tote", color: null }],
      }),
    );
    expect(await makeBag("key", TRIP, "tote", { as: AS })).toEqual({
      id: AS,
      name: "Tote",
    });
    expect(writes(asked).map(({ did }) => did)).toEqual([
      "POST bags",
      "POST trip_bags",
    ]);
  });

  it("stays one pet, with its usual things once", async () => {
    const { addPet } = await import("@/features/pets/actions");
    const listed = (things: unknown[]) =>
      fakeApi(
        rows({
          "GET spaces": [{ id: SPACE }],
          "POST pets": taken,
          "GET pets": [{ id: AS }],
          "GET pet_items": things,
        }),
      );
    const form = { ...care, name: "Rex", kind: "dog", starter: "on" };
    const again = listed([{ id: COAT }]);
    expect(await addPet("key", sentForm(form))).toEqual({ ok: true });
    expect(writes(again).map(({ did }) => did)).toEqual(["POST pets"]);
    // The first time it broke off after the pet itself.
    const half = listed([]);
    expect(await addPet("key", sentForm(form))).toEqual({ ok: true });
    expect(writes(half).map(({ did }) => did)).toEqual([
      "POST pets",
      "POST pet_items",
    ]);
  });

  it("stays one list of ideas", async () => {
    const { addIdeas } = await import("@/features/shelf/actions");
    const asked = fakeApi(
      rows({ "POST activities": taken, "GET activities": [{ id: AS }] }),
    );
    await addIdeas("key", TRIP, "Sledding\nMuseum", AS);
    expect(writes(asked)).toHaveLength(1);
    const [{ body }] = writes(asked);
    expect((body as { id: string }[]).map(({ id }) => id === AS)).toEqual([
      true,
      false,
    ]);
  });

  it("stays one “Get ready”", async () => {
    const { addGetReady } = await import("@/features/itinerary/change-actions");
    const ready = { ...plan, title: "Get ready", start_time: "18:15:00" };
    const asked = fakeApi((one) => {
      if (one.did === "GET trips") return [{ ...trip, get_ready_minutes: 45 }];
      if (one.did === "POST activities") return taken;
      if (one.did !== "GET activities") return [];
      return one.where.get("id") === `eq.${AS}` ? [ready] : [plan];
    });
    expect(await addGetReady("key", DINNER, "19:00", AS)).toBe(AS);
    expect(writes(asked)).toHaveLength(1);
  });

  it("stays one copy of a look, with its clothes", async () => {
    const { copyLook } = await import("@/features/outfits/about-actions");
    const asked = fakeApi(
      rows({
        "GET outfits": [{ id: LOOK, space_id: SPACE, name: null }],
        "GET outfit_items": [{ outfit_id: LOOK, packing_item_id: COAT }],
        "POST outfits": taken,
      }),
    );
    expect(await copyLook("key", LOOK, null, AS)).toBe(AS);
    expect(writes(asked).map(({ did }) => did)).toEqual([
      "POST outfits",
      "POST outfit_items",
    ]);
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
