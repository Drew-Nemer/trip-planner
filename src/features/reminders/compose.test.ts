import { describe, expect, it, vi } from "vitest";
import type { OutfitView } from "@/features/outfits/queries";
import type { PlanTiming } from "@/features/travel/timing";
import type { Activity, PackingItem } from "@/lib/database.types";
import { routes } from "@/lib/routes";
import { composeReminders, type TripFacts } from "./compose";

vi.mock("server-only", () => ({}));

const plan = (id: string, fields: Partial<Activity>) =>
  ({
    id,
    title: "Plan",
    category: "activity",
    status: "planned",
    day: "2027-01-02",
    end_day: null,
    start_time: null,
    end_time: null,
    leave_at: null,
    travel_mode: null,
    travel_minutes: null,
    location: null,
    goers: null,
    ...fields,
  }) as Activity;

const leaving = (
  leaveBy: string | null,
  more: Partial<PlanTiming> = {},
): PlanTiming => ({
  travelMinutes: 25,
  guess: false,
  spareMinutes: 10,
  departs: null,
  from: "Pine Lodge",
  leaveBy,
  getReadyBy: null,
  changing: false,
  mode: "drive",
  locked: false,
  ...more,
});

const thing = (name: string, fields: Partial<PackingItem> = {}) =>
  ({
    id: name,
    name,
    category: "clothes",
    packed: false,
    person_id: null,
    home: null,
    home_only: false,
    created_at: "2026-12-20T12:00:00Z",
    ...fields,
  }) as PackingItem;

const look = (
  id: string,
  plans: Activity[],
  pieces: PackingItem[],
  fields: Partial<OutfitView> = {},
) =>
  ({
    id,
    own_name: "Velvet night",
    look: null,
    person_id: null,
    day: null,
    time_of_day: null,
    choice_count: 1,
    chosen: null,
    plans,
    pieces,
    looks: [pieces],
    ...fields,
  }) as OutfitView;

const SAM = { id: "sam", name: "Sam" };
const ALEX = { id: "alex", name: "Alex" };

/** Two weeks of trip around the day that is tested, so nobody leaves on it. */
const facts = (
  plans: Activity[],
  timings: Record<string, PlanTiming>,
  more: Partial<TripFacts> = {},
): TripFacts => ({
  trip: { id: "trip", start_date: "2026-12-28", end_date: "2027-01-10" },
  plans,
  stops: [],
  timings: new Map(Object.entries(timings)),
  people: [SAM, ALEX],
  looks: [],
  items: [],
  ticks: [],
  zoneOf: () => "America/New_York",
  ...more,
});

const compose = (one: TripFacts, who: string | null = null) =>
  composeReminders(one, who).filter(
    ({ kind, path }) => kind !== "evening" || !path.includes("/leaving"),
  );

/** Kind, the UTC minute it is sent, and its title. */
const said = (one: TripFacts, who: string | null = null) =>
  compose(one, who).map(
    ({ kind, send_at, title }) =>
      `${kind} ${send_at.toISOString().slice(0, 16)} ${title}`,
  );

const dinner = plan("dinner", {
  title: "Dinner at Harrison's",
  category: "food",
  start_time: "18:45:00",
});
const lesson = plan("lesson", { title: "Ski lesson", start_time: "09:00:00" });

describe("composeReminders", () => {
  it("speaks before each leaving, and the evening before of the first", () => {
    expect(
      said(
        facts([dinner, lesson], {
          dinner: leaving("18:15"),
          lesson: leaving("08:25"),
        }),
      ),
    ).toEqual([
      "leave 2027-01-02T13:15 Leave by 8:25 AM for the ski lesson",
      "leave 2027-01-02T23:05 Leave by 6:15 PM for dinner at Harrison's",
      "evening 2027-01-02T01:00 Tomorrow: leave by 8:25 AM for the ski lesson",
    ]);
  });

  it("is useless soon after it was time to go", () => {
    const [leave, evening] = compose(
      facts([dinner], { dinner: leaving("18:15") }),
    );
    expect(leave.useless_after.toISOString()).toBe("2027-01-02T23:20:00.000Z");
    expect(evening.useless_after.toISOString()).toBe(
      "2027-01-02T03:30:00.000Z",
    );
  });

  it("says what is first when nobody knows the way there", () => {
    const [one, ...more] = compose(
      facts([dinner, lesson], { dinner: leaving("18:15") }),
    ).filter(({ kind }) => kind === "evening");
    expect(more).toEqual([]);
    expect(one.title).toBe("Tomorrow: ski lesson at 9 AM");
    expect(one.body).toBe(
      "Set your wake-up alarm in Clock. If it isn’t close by, check the way there tonight.",
    );
  });

  it("says nothing where there is nothing to say", () => {
    const plans = (["idea", "skipped", "done"] as const).map((status) =>
      plan(status, { ...dinner, id: status, status }),
    );
    const timings = {
      idea: leaving("18:15"),
      skipped: leaving("18:15"),
      done: leaving("18:15"),
      dinner: leaving(null),
    };
    const untimed = plan("walk", { title: "Walk around town" });
    const early = plan("up", { title: "Wake up", start_time: "07:00:00" });
    expect(said(facts([...plans, untimed, early], timings))).toEqual([]);
    expect(
      said(
        facts([dinner], { dinner: leaving("18:15") }, { zoneOf: () => null }),
      ),
    ).toEqual([]);
  });

  it("tells each person only of the plans they go to", () => {
    const forAlex = plan("shops", {
      title: "Shops",
      goers: ["alex"],
      start_time: "10:00:00",
    });
    const both = facts([dinner, forAlex], {
      dinner: leaving("18:15"),
      shops: leaving("09:30"),
    });
    expect(said(both, "sam")).toEqual([
      "leave 2027-01-02T23:05 Leave by 6:15 PM for dinner at Harrison's",
      "evening 2027-01-02T01:00 Tomorrow: leave by 6:15 PM for dinner at Harrison's",
    ]);
    expect(said(both, "alex")).toHaveLength(3);
    expect(said(both)).toHaveLength(3);
  });

  it("opens the plan, the day and the look", () => {
    const dress = thing("Velvet dress");
    const paths = compose(
      facts(
        [dinner],
        { dinner: leaving("18:15", { getReadyBy: "17:15" }) },
        { looks: [look("velvet", [dinner], [dress])] },
      ),
    ).map(({ kind, path }) => [kind, `/s/key${path}`]);
    expect(Object.fromEntries(paths)).toEqual({
      leave: `${routes.trip("key", "trip")}?day=2027-01-02#plan-dinner`,
      ready: routes.outfit("key", "trip", "velvet"),
      evening: `${routes.trip("key", "trip")}?day=2027-01-02`,
    });
  });
});

describe("time to get ready", () => {
  const dress = thing("Velvet dress");
  const timed = { dinner: leaving("18:15", { getReadyBy: "17:15" }) };
  const ready = (looks: OutfitView[], who: string | null = null) =>
    compose(facts([dinner], timed, { looks }), who).find(
      ({ kind }) => kind === "ready",
    );

  it("names the look and when to be out", () => {
    const one = ready([look("velvet", [dinner], [dress])]);
    expect(one?.title).toBe("Get ready at 5:15 PM for dinner at Harrison's");
    expect(one?.body).toBe("Wear: Velvet night. Leave by 6:15 PM.");
    expect(one?.send_at.toISOString()).toBe("2027-01-02T22:05:00.000Z");
  });

  it("is only for whoever wears one, with something on it", () => {
    const hers = look("velvet", [dinner], [dress], { person_id: "sam" });
    expect(ready([hers], "sam")).toBeDefined();
    expect(ready([hers], "alex")).toBeUndefined();
    expect(ready([look("empty", [dinner], [])])).toBeUndefined();
    expect(ready([])).toBeUndefined();
  });
});

describe("the evening before leaving a place", () => {
  const train = plan("train", {
    title: "Train to Burlington",
    category: "travel",
    travel_mode: "train",
    start_time: "08:45:00",
    day: "2026-12-28",
  });
  const boots = thing("Black boots", { person_id: "sam" });
  const eve = (items: PackingItem[], who: string | null = null) =>
    composeReminders(
      facts(
        [train, dinner],
        { train: leaving("08:05", { from: "home" }) },
        { items, looks: [look("velvet", [dinner], [boots])] },
      ),
      who,
    ).find(
      ({ activity_id, kind }) => activity_id === "train" && kind !== "leave",
    );

  it("says what is still out, clothes for a plan first", () => {
    const one = eve([thing("Ski socks"), thing("Charger"), boots]);
    expect(one?.title).toBe("Pack tonight: 2 things. Leave by 8:05 AM");
    expect(one?.body).toMatch(/^Still out: Black boots and Ski socks\. Set/);
    expect(one?.path).toBe("/t/trip/leaving?day=2026-12-28");
    expect(one?.send_at.toISOString()).toBe("2026-12-28T01:00:00.000Z");
  });

  it("counts only their own things", () => {
    expect(eve([thing("Ski socks"), boots], "alex")?.title).toMatch(
      /1 thing\./,
    );
  });

  it("has a word for a day of leaving with everything packed", () => {
    const one = eve([thing("Ski socks", { packed: true })]);
    expect(one?.title).toBe("Tomorrow: leave by 8:05 AM for the train…");
    expect(one?.path).toBe("/t/trip?day=2026-12-28");
  });

  it("does not take a dinner from the next hotel for the time to leave", () => {
    const inn = plan("inn", {
      title: "Check in at Pine Inn",
      category: "lodging",
      day: "2026-12-28",
      end_day: "2027-01-02",
    });
    const evening = { ...dinner, day: "2026-12-28" };
    const [one] = composeReminders(
      facts(
        [inn, evening],
        { dinner: leaving("18:15", { from: "Pine Inn" }) },
        { items: [thing("Ski socks")] },
      ),
      null,
    ).filter(({ kind }) => kind === "evening");
    expect(one.title).toBe("Pack tonight: 1 thing. You leave tomorrow");
    expect(one.body).toBe("Still out: Ski socks.");
  });
});

describe("the journey home", () => {
  it("sets off when it starts", () => {
    const home = plan("home", {
      title: "Drive home",
      category: "travel",
      goes_to: "home",
      start_time: "09:00:00",
      end_time: "13:00:00",
    });
    expect(said(facts([home], {}))).toContain(
      "leave 2027-01-02T13:50 Leave at 9 AM to drive home",
    );
    const lodge = { ...home, title: "Back to the lodge", goes_to: "stay" };
    expect(said(facts([lodge as Activity], {})).join()).not.toContain("Leave");
  });
});

describe("a trip that starts with a drive", () => {
  const drive = plan("drive", {
    title: "Drive to the mountains",
    category: "travel",
    travel_mode: "drive",
    start_time: "09:30:00",
    day: "2026-12-28",
  });
  const inn = plan("inn", {
    title: "Mountain inn",
    category: "lodging",
    start_time: "15:00:00",
    day: "2026-12-28",
    end_day: "2027-01-10",
  });
  const lunch = plan("lunch", {
    title: "Lunch",
    category: "food",
    start_time: "11:30:00",
    day: "2026-12-28",
  });
  const fromDrive = {
    from: "Drive to the mountains",
    fromId: "drive",
    travelMinutes: 5,
  };
  const timings = {
    inn: leaving("14:35", fromDrive),
    lunch: leaving("11:15", fromDrive),
  };

  it("goes by the drive, before it and the evening before", () => {
    const trip = facts([drive, inn], timings, { items: [thing("Ski socks")] });
    expect(said(trip)).toEqual([
      "leave 2026-12-28T14:20 Leave at 9:30 AM to drive to the mountains",
    ]);
    const evening = composeReminders(trip, null).find(
      ({ kind }) => kind === "evening",
    );
    expect(evening?.title).toBe("Pack tonight: 1 thing. Leave at 9:30 AM");
    expect(evening?.body).toBe(
      "Still out: Ski socks. Set your wake-up alarm in Clock. Leave at 9:30 AM to drive to the mountains.",
    );
    expect(evening?.activity_id).toBe("drive");
  });

  it("says when they are there, once that is known", () => {
    const long = { ...drive, travel_minutes: 200, location: "Stowe, VT" };
    const [leave] = compose(facts([long], {}));
    expect(leave.body).toBe("You get there around 12:50 PM. To Stowe, VT.");
  });

  it("never takes the hour they arrive for the hour they leave", () => {
    for (const title of ["Arrive in Stowe", "Coach arrives in Dorset"]) {
      const trip = facts([{ ...drive, title }], {});
      expect(composeReminders(trip, null).map(({ kind }) => kind)).toEqual([
        "evening",
      ]);
    }
  });

  it("does not speak of the next plan while they are still driving", () => {
    const leaves = (one: Activity) =>
      said(facts([one, lunch], timings)).filter((line) =>
        line.includes("lunch"),
      );
    expect(leaves(drive)).toEqual([]);
    expect(leaves({ ...drive, end_time: "12:00:00" })).toEqual([]);
    expect(leaves({ ...drive, end_time: "10:30:00" })).toEqual([
      "leave 2026-12-28T16:05 Leave by 11:15 AM for lunch",
    ]);
  });

  it("does not call the drive a place to come from", () => {
    const short = { ...drive, end_time: "10:30:00" };
    const one = compose(facts([short, lunch], timings)).find(
      ({ activity_id }) => activity_id === "lunch",
    );
    expect(one?.body).toBe(
      "Starts at 11:30 AM. 5 min drive + 10 min to spare.",
    );
  });
});
