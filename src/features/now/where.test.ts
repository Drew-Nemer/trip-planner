import { describe, expect, it } from "vitest";
import type { Said } from "@/features/leaving/steps";
import { planTimings } from "@/features/travel/timing";
import type { Activity } from "@/lib/database.types";
import { firstOf, type Where, whereInDay } from "./where";

function plan(id: string, fields: Partial<Activity> = {}): Activity {
  return {
    id,
    space_id: "space",
    trip_id: "trip",
    title: id,
    category: "activity",
    status: "planned",
    day: "2027-01-02",
    start_time: null,
    end_time: null,
    end_day: null,
    location: null,
    url: null,
    phone: null,
    confirmation: null,
    cost: null,
    notes: null,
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
    ...fields,
  };
}

const trip = { start_date: "2027-01-01", end_date: "2027-01-03" };

const lodge = plan("Lodge", {
  category: "lodging",
  day: "2027-01-01",
  start_time: "16:00:00",
  end_day: "2027-01-03",
  end_time: "11:00:00",
});
const train = plan("Train north", {
  category: "travel",
  travel_mode: "train",
  day: "2027-01-01",
  start_time: "08:15:00",
  end_time: "13:40:00",
});
const ski = plan("Skiing", { start_time: "10:00:00", end_time: "14:00:00" });
const market = plan("Winter market");
// Twenty minutes away: leave by 18:30. Dressed for: get ready from 17:30.
const dinner = plan("Dinner", {
  category: "food",
  start_time: "19:00:00",
  end_time: "21:00:00",
  travel_minutes: 20,
});
const brunch = plan("Brunch", {
  category: "food",
  day: "2027-01-03",
  start_time: "10:00:00",
  travel_minutes: 10,
});
const all = [lodge, train, ski, market, dinner, brunch];
const outfits = new Map([["Dinner", new Set(["black dress"])]]);

function ask(now: string, plans = all, said: Said[] = []): Where {
  const timings = planTimings(plans, new Map(), 60, outfits);
  return whereInDay({ trip, plans, timings, said, now });
}

/** The answer in a few words: "there: Skiing, then Dinner". */
function told(now: string, plans = all, said: Said[] = []): string {
  const { step, on, next } = ask(now, plans, said);
  const at = on.map((one) => one.plan.title).join(" + ");
  const what = next?.isCheckOut
    ? `out of ${next.plan.title}`
    : next?.plan.title;
  return `${step}${at && `: ${at}`}${what ? `, then ${what}` : ""}`;
}

describe("a day of the trip, by the clock alone", () => {
  it.each([
    ["08:00", "free, then Skiing"],
    ["10:00", "there: Skiing, then Dinner"],
    ["13:59", "there: Skiing, then Dinner"],
    ["14:00", "free, then Dinner"],
    ["17:29", "free, then Dinner"],
    ["17:30", "get-ready, then Dinner"],
    ["18:19", "get-ready, then Dinner"],
    ["18:20", "leave, then Dinner"],
    ["18:34", "leave, then Dinner"],
    ["18:35", "on-the-way, then Dinner"],
    ["19:00", "there: Dinner"],
    ["21:00", "evening-before, then Brunch"],
  ])("at %s it is %s", (time, answer) => {
    expect(told(`2027-01-02T${time}`)).toBe(answer);
  });

  it("gives the times that lead up to what is next", () => {
    const { next, later, anytime } = ask("2027-01-02T09:00");
    expect(next).toMatchObject({ at: "2027-01-02T10:00", leaveAt: null });
    expect(later).toHaveLength(1);
    expect(later[0]).toMatchObject({
      at: "2027-01-02T19:00",
      readyAt: "2027-01-02T17:30",
      leaveAt: "2027-01-02T18:30",
      timing: { travelMinutes: 20 },
    });
    expect(anytime.map(({ title }) => title)).toEqual(["Winter market"]);
  });
});

describe("before and after the trip", () => {
  it("counts down until six on the evening before", () => {
    expect(told("2026-12-20T20:00")).toBe("before");
    expect(told("2026-12-31T17:59")).toBe("before");
    expect(told("2026-12-31T18:00")).toBe("evening-before, then Train north");
  });

  it("has an evening before when nothing is planned for tomorrow", () => {
    expect(told("2026-12-31T19:00", [])).toBe("evening-before");
  });

  it("is over once the last day is", () => {
    expect(told("2027-01-03T20:00")).toBe("done");
    expect(told("2027-01-04T08:00")).toBe("after");
  });

  it("begins with a plan that is before the first day", () => {
    const early = { ...train, day: "2026-12-31" };
    expect(told("2026-12-31T07:00", [early])).toBe("free, then Train north");
  });
});

describe("travelling", () => {
  it("is on the way while the train is going, whatever is next", () => {
    expect(told("2027-01-01T09:00")).toBe(
      "on-the-way: Train north, then Lodge",
    );
    const lunch = plan("Lunch", {
      category: "food",
      day: "2027-01-01",
      start_time: "13:50:00",
      travel_minutes: 15,
    });
    expect(told("2027-01-01T13:35", [train, lunch])).toBe(
      "on-the-way: Train north, then Lunch",
    );
    expect(told("2027-01-01T13:40", [train, lunch])).toBe(
      "on-the-way, then Lunch",
    );
  });

  it("sets off on a drive when the drive starts", () => {
    const drive = plan("Drive to the coast", {
      category: "travel",
      travel_mode: "drive",
      start_time: "10:00:00",
      travel_minutes: 180,
    });
    expect(told("2027-01-02T09:49", [drive])).toMatch(/^free/);
    expect(told("2027-01-02T09:50", [drive])).toMatch(/^leave/);
    const { step, on } = ask("2027-01-02T12:30", [drive]);
    expect(step).toBe("on-the-way");
    expect(on[0]).toMatchObject({ until: "2027-01-02T13:00", isGuess: true });
  });

  it("is off a ride when its road is behind them, not when dinner starts", () => {
    // Sixteen kilometres as the crow flies.
    const hill = plan("Sledding", {
      start_time: "16:30:00",
      end_time: "18:00:00",
      lat: 44.53,
      lon: -72.78,
    });
    const ride = plan("Taxi to the lodge", {
      category: "travel",
      travel_mode: "ride",
      start_time: "18:15:00",
      lat: 44.45,
      lon: -72.61,
    });
    const late = plan("Supper", { start_time: "19:45:00", travel_minutes: 20 });
    const plans = [hill, ride, late];
    const riding = ask("2027-01-02T18:20", plans);
    expect(riding.step).toBe("on-the-way");
    expect(riding.on[0].isGuess).toBe(true);
    const { until } = riding.on[0];
    expect(until > "2027-01-02T18:35").toBe(true);
    expect(until < "2027-01-02T18:55").toBe(true);
    // Said is better than guessed, and without the map it is two hours still.
    const said = { ...ride, travel_minutes: 12 };
    expect(ask("2027-01-02T18:20", [hill, said, late]).on[0].until).toBe(
      "2027-01-02T18:27",
    );
    const nowhere = { ...ride, lat: null, lon: null };
    expect(ask("2027-01-02T18:20", [hill, nowhere, late]).on[0].until).toBe(
      "2027-01-02T19:45",
    );
  });
});

describe("plans that say little", () => {
  const lunch = plan("Lunch", { category: "food", start_time: "12:00:00" });

  it("takes a plan without an end to last two hours", () => {
    expect(ask("2027-01-02T13:59", [lunch]).on).toEqual([
      { plan: lunch, until: "2027-01-02T14:00", isGuess: true },
    ]);
    expect(told("2027-01-02T14:00", [lunch])).toBe("done");
  });

  it("or until the next one starts", () => {
    const museum = plan("Museum", { start_time: "13:00:00" });
    expect(told("2027-01-02T12:30", [lunch, museum])).toBe(
      "there: Lunch, then Museum",
    );
    expect(told("2027-01-02T13:00", [lunch, museum])).toBe("there: Museum");
  });

  it("shows two things at once, the later one first", () => {
    const photos = plan("Photos", {
      category: "photo",
      start_time: "13:00:00",
      end_time: "13:20:00",
    });
    expect(told("2027-01-02T13:10", [ski, photos])).toBe(
      "there: Photos + Skiing",
    );
  });

  it("stays free all day when something is planned without a time", () => {
    expect(told("2027-01-02T15:00", [market])).toBe("free");
  });

  it("stays at a party after midnight", () => {
    const party = plan("Party", {
      start_time: "22:00:00",
      end_time: "01:30:00",
    });
    expect(told("2027-01-03T01:29", [party])).toBe("there: Party");
    expect(told("2027-01-03T01:30", [party])).toBe("done");
  });
});

describe("plans for a part of the day", () => {
  const morning = plan("Sledding", { place_at: 540 });
  const photos = plan("Photos", { place_at: 900 });
  const drinks = plan("Drinks", { place_at: 1230 });
  const party = plan("Snow show", {
    start_time: "17:00:00",
    end_time: "18:00:00",
    travel_minutes: 20,
  });
  const day = [drinks, photos, party, morning];
  /** "Sledding, then Photos", from the plans with no hour alone. */
  const loosely = (time: string, plans = day) => {
    const { on, next } = ask(`2027-01-02T${time}`, plans).loose;
    return [on.map((one) => one.plan.title).join(" + "), next?.title];
  };

  it.each([
    ["08:20", "", "Sledding"],
    ["09:30", "Sledding", "Photos"],
    ["11:30", "", "Photos"],
    // The show comes first now, and has an hour.
    ["15:00", "Photos", undefined],
    ["17:10", "Photos", "Drinks"],
    ["17:30", "", "Drinks"],
    ["22:15", "Drinks", undefined],
  ])("at %s they are at %j, then %j", (time, on, next) => {
    expect(loosely(time)).toEqual([on, next]);
  });

  it("never passes for an hour, or for a time to leave by", () => {
    const { on, next, later } = ask("2027-01-02T08:20", day);
    expect(on).toEqual([]);
    expect(next?.plan).toBe(party);
    expect(later).toEqual([]);
    expect(told("2027-01-02T08:20", day)).toBe("free, then Snow show");
  });

  it("is out of the way once it is time to leave for what has an hour", () => {
    const tea = plan("Tea", { place_at: 990 });
    const plans = [party, tea, photos];
    expect(loosely("16:00", plans)).toEqual(["Photos", "Tea"]);
    expect(loosely("16:25", plans)).toEqual(["", undefined]);
  });

  it("leaves the day open until its last part is over", () => {
    expect(told("2027-01-02T08:20", [morning])).toBe("free");
    expect(told("2027-01-02T10:00", [morning])).toBe("free");
    expect(told("2027-01-02T12:00", [morning])).toBe("done");
  });

  it("comes in the order of the day when there is no part either", () => {
    const later = plan("Museum", { created_at: "2026-12-29T00:00:00Z" });
    const { anytime } = ask("2027-01-02T10:00", [later, morning, market]);
    expect(anytime).toEqual([market, later]);
  });
});

describe("what is not somewhere to be", () => {
  it("leaves out maybes, skipped plans and plans marked done", () => {
    const plans = [
      plan("Spa", { status: "idea", start_time: "10:00:00" }),
      plan("Sledding", { status: "skipped", start_time: "11:00:00" }),
      plan("Coffee", { status: "done", start_time: "09:00:00" }),
      plan("Maybe a walk", { status: "idea" }),
    ];
    expect(told("2027-01-02T09:30", plans)).toBe("done");
    expect(ask("2027-01-02T09:30", plans).anytime).toEqual([]);
  });

  it("takes her own Get ready as when to start, not as a place", () => {
    const getReady = plan("Get ready", { start_time: "17:00:00" });
    const plans = [getReady, dinner];
    expect(told("2027-01-02T16:59", plans)).toBe("free, then Dinner");
    expect(told("2027-01-02T17:00", plans)).toBe("get-ready, then Dinner");
  });

  it("is about tomorrow when only going to bed is left", () => {
    const bed = plan("Lights out", { start_time: "23:00:00" });
    expect(told("2027-01-02T21:30", [bed, brunch])).toBe(
      "evening-before, then Brunch",
    );
    expect(told("2027-01-02T15:00", [bed, brunch])).toBe(
      "free, then Lights out",
    );
  });
});

describe("checking out", () => {
  it("is something to be in time for", () => {
    expect(told("2027-01-03T08:00", [lodge])).toBe("free, then out of Lodge");
    expect(told("2027-01-03T11:00", [lodge])).toBe("done");
  });

  it("is not asked of someone who is on the early train", () => {
    const home = { ...train, day: "2027-01-03" };
    expect(told("2027-01-03T09:00", [lodge, home])).toBe(
      "on-the-way: Train north",
    );
  });

  it("is behind them on the drive home, which takes its hours", () => {
    const home = plan("Drive home", {
      category: "travel",
      day: "2027-01-03",
      goes_to: "home",
      start_time: "09:00:00",
      end_time: "13:00:00",
    });
    expect(told("2027-01-03T12:00", [lodge, home])).toBe(
      "on-the-way: Drive home",
    );
    // With no more than one hour given, that is when they want to be back.
    const back = { ...home, end_time: null, travel_minutes: 60 };
    expect(told("2027-01-03T08:20", [back])).toBe(
      "on-the-way, then Drive home",
    );
  });

  it("still counts when they come back first", () => {
    const back = plan("Back to the lodge", {
      category: "travel",
      day: "2027-01-03",
      start_time: "10:15:00",
    });
    const shuttle = plan("Shuttle", {
      category: "travel",
      travel_mode: "shuttle",
      day: "2027-01-03",
      start_time: "09:00:00",
      end_time: "09:10:00",
    });
    expect(told("2027-01-03T10:30", [lodge, shuttle, back])).toBe(
      "free, then out of Lodge",
    );
  });
});

describe("what they said on the way", () => {
  const says = (step: Said["step"], plan_id: string, leave_on: string) => [
    { step, plan_id, leave_on },
  ];
  const meal = {
    ...plan("Welcome dinner", { category: "food", travel_minutes: 20 }),
    day: "2027-01-01",
    start_time: "19:00:00",
  };

  it("puts them at a plan before it starts", () => {
    const said = says("here", "Dinner", "2027-01-02");
    expect(told("2027-01-02T18:50")).toBe("on-the-way, then Dinner");
    expect(told("2027-01-02T18:50", all, said)).toBe("there: Dinner");
    expect(told("2027-01-02T21:00", all, said)).toBe(
      "evening-before, then Brunch",
    );
  });

  it("lets them into the room before its time", () => {
    const plans = [{ ...lodge, travel_minutes: 30 }, meal];
    const said = says("check-in", "Lodge", "2027-01-01");
    expect(told("2027-01-01T15:35", plans)).toBe("on-the-way, then Lodge");
    expect(told("2027-01-01T15:35", plans, said)).toBe(
      "free, then Welcome dinner",
    );
  });

  it("and out of it before its time", () => {
    const said = says("check-out", "Lodge", "2027-01-03");
    expect(told("2027-01-03T10:30", [lodge], said)).toBe("done");
  });

  it("ends the ride that brought them there", () => {
    const off = says("here", "Train north", "2027-01-01");
    expect(told("2027-01-01T13:30", all, off)).toBe("free, then Lodge");
    const inside = says("check-in", "Lodge", "2027-01-01");
    expect(told("2027-01-01T13:30", [train, lodge, meal], inside)).toBe(
      "free, then Welcome dinner",
    );
    const out = says("check-out", "Lodge", "2027-01-01");
    expect(told("2027-01-01T13:30", all, out)).toMatch(/^on-the-way: Train/);
  });

  it("says nothing about another day", () => {
    const said = says("here", "Dinner", "2027-01-01");
    expect(told("2027-01-02T18:50", all, said)).toBe("on-the-way, then Dinner");
  });
});

describe("the first thing on a day", () => {
  it("is known while dinner is still to come", () => {
    const timings = planTimings(all, new Map(), 60, outfits);
    const wake = plan("Wake up", { day: "2027-01-03", start_time: "08:00:00" });
    expect(firstOf("2027-01-03", [wake, ...all], timings)).toMatchObject({
      plan: { title: "Brunch" },
      leaveAt: "2027-01-03T09:40",
    });
    expect(firstOf("2027-01-05", all, timings)).toBeNull();
  });
});
