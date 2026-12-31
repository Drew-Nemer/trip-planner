import { describe, expect, it } from "vitest";
import { type Look, stopsOf } from "@/features/board/stops";
import { buildItinerary } from "@/features/itinerary/days";
import { stampOf } from "@/features/itinerary/over";
import { leavingsOf } from "@/features/leaving/leavings";
import { whereInDay } from "@/features/now/where";
import type { PlanTiming } from "@/features/travel/timing";
import type { Activity, Todo } from "@/lib/database.types";
import { momentOf } from "./moments";
import {
  type NeedFacts,
  needsOf,
  pileOf,
  roundOf,
  setAside,
  theThing,
} from "./needs";

const plan = (id: string, day: string, over: Partial<Activity>) =>
  ({
    id,
    title: id,
    category: "activity",
    status: "planned",
    day,
    start_time: null,
    end_time: null,
    end_day: null,
    leave_at: null,
    location: null,
    lat: null,
    lon: null,
    arrives_at: null,
    travel_mode: null,
    created_at: "2026-12-01T00:00:00Z",
    ...over,
  }) as Activity;

const FRI = "2027-01-01";
const SAT = "2027-01-02";
const SUN = "2027-01-03";
const trip = {
  id: "trip",
  start_date: FRI,
  end_date: SUN,
  repacking_since: null,
};
const drive = plan("Drive up", FRI, {
  category: "travel",
  travel_mode: "drive",
  start_time: "09:00:00",
});
const lodge = plan("Check in at Pine Lodge", FRI, {
  category: "lodging",
  start_time: "15:00:00",
  end_day: SUN,
  end_time: "11:00:00",
});
const dinner = plan("Dinner", SAT, {
  category: "food",
  start_time: "19:30:00",
  location: "Harrison's, Stowe",
});
const brunch = plan("Brunch", SUN, {
  category: "food",
  start_time: "13:00:00",
});
const plans = [drive, lodge, dinner, brunch];

const piece = (id: string, name: string, packed: boolean) => ({
  id,
  name,
  slot: "accessory" as const,
  packed,
  packed_at: null,
});
const look = (id: string, over: Partial<Look> = {}): Look => ({
  name: id,
  href: `/looks/${id}`,
  pieces: [],
  styling: null,
  bag: [],
  ...over,
});
const looks = {
  drive: look("drive", { bag: [piece("jeans", "Blue jeans", true)] }),
  dinner: look("dinner", {
    bag: [
      piece("dress", "Black dress", true),
      piece("necklace", "Gold necklace", false),
      piece("clutch", "Clutch", false),
    ],
  }),
};
const wornAt = [
  { id: "drive", person_id: "her", plans: [drive] },
  { id: "dinner", person_id: "her", plans: [dinner] },
];
const timing: PlanTiming = {
  travelMinutes: 12,
  guess: false,
  spareMinutes: 8,
  departs: null,
  from: "Pine Lodge",
  leaveBy: "19:10",
  getReadyBy: "18:20",
  changing: false,
  mode: "drive",
  locked: false,
};
const todo = (id: string, due_date: string | null, over = {}) =>
  ({ id, title: id, due_date, person_id: null, done: false, ...over }) as Todo;

const all = stopsOf(buildItinerary(trip, plans), wornAt, {
  id: "her",
} as never);

function facts(
  today: string,
  time: [number, number?],
  over: Partial<NeedFacts> = {},
): NeedFacts {
  const now = { today, minutes: time[0] * 60 + (time[1] ?? 0) };
  const day = { trip, plans, timings: new Map([["Dinner", timing]]) };
  const where = whereInDay({ ...day, now: stampOf(now) });
  const days = all.map((one) => ({ ...one, tonight: null }));
  const shown = days.find((one) => one.day === today);
  return {
    trip,
    now,
    where,
    who: { id: "her", days, plans, links: { outfits: "/outfits" } },
    looks,
    today: shown ? momentOf(shown, { now, where }, day) : null,
    leavings: leavingsOf(trip, plans).map((leaving) => ({
      ...leaving,
      done: false,
      tonight: 2,
      last: 5,
    })),
    leavingHref: (on) => `/leaving/${on}`,
    townOn: () => "Stowe",
    said: [],
    todos: [],
    checks: 0,
    hasPlace: true,
    weather: null,
    ...over,
  };
}
const titles = (given: NeedFacts) => needsOf(given).map(({ title }) => title);

describe("needsOf", () => {
  it("asks for what the next look still misses, for tonight", () => {
    const [first, second] = needsOf(facts(SAT, [12]));
    expect(first).toMatchObject({
      title: "Pack the gold necklace",
      line: "For dinner tonight",
      button: "Packed",
    });
    expect(second.title).toBe("Pack the clutch");
  });

  it("names a plan that is itself something to do", () => {
    const drive = look("drive", { bag: [piece("jeans", "Blue jeans", false)] });
    const needs = needsOf(
      facts("2026-12-30", [9], { looks: { ...looks, drive } }),
    );
    expect(needs.find(({ id }) => id === "pack-jeans")?.line).toBe(
      "Drive up, Friday",
    );
  });

  it("then for a look on the first day without one", () => {
    expect(needsOf(facts(SAT, [12])).at(-1)).toMatchObject({
      title: "Pick an outfit for brunch",
      line: "Tomorrow, 1 PM",
      act: { does: "open", plan: "Brunch", view: "outfits" },
    });
  });

  it("says nothing of packing for a look that was already worn", () => {
    expect(titles(facts(SUN, [0, 30])).join()).not.toContain("Pack ");
  });

  it("says nothing of packing on a trip where nobody ticked anything", () => {
    const unticked = Object.fromEntries(
      Object.entries(looks).map(([id, one]) => [
        id,
        { ...one, bag: one.bag.map((thing) => ({ ...thing, packed: false })) },
      ]),
    );
    expect(titles(facts(SAT, [12], { looks: unticked })).join()).not.toContain(
      "Pack ",
    );
    expect(titles(facts("2026-12-30", [12], { looks: unticked }))[0]).toBe(
      "Pack the blue jeans",
    );
  });

  it("starts packing seven days before", () => {
    expect(titles(facts("2026-12-25", [12]))[0]).toBe("Pack the gold necklace");
    expect(titles(facts("2026-12-24", [12]))).toEqual([
      "Pick an outfit for brunch",
    ]);
    expect(titles(facts("2026-12-01", [12]))).toEqual([]);
  });

  it("brings up leaving two hours before, and in front for the last half hour", () => {
    expect(titles(facts(SAT, [17])).join()).not.toContain("Leave by");
    expect(titles(facts(SAT, [17, 10]))).toEqual([
      "Pack the gold necklace",
      "Pack the clutch",
      "Leave by 7:10 PM",
      "Pick an outfit for brunch",
    ]);
    const early = needsOf(facts(SAT, [17, 30])).find(
      ({ picture }) => picture.of === "thing",
    );
    const late = needsOf(facts(SAT, [18, 45]))[0];
    expect(early?.first).toBe(false);
    expect(late).toMatchObject({
      first: true,
      line: "12 min to Harrison's",
      button: "Directions",
    });
    // Set aside at half past five, it comes back.
    expect(late.id).not.toBe(early?.id);
  });

  it("keeps the way there at hand once the time to leave is past", () => {
    const [need] = needsOf(facts(SAT, [19, 20]));
    expect(need).toMatchObject({
      id: "leave-Dinner-now",
      title: "12 min to Harrison's",
      line: "There at 7:32 PM if you leave now",
      button: "Directions",
    });
    expect(titles(facts(SAT, [19, 30])).join()).not.toContain("Harrison's");
  });

  it("speaks of leaving the evening before and on the day", () => {
    expect(titles(facts(SAT, [19, 40]))[0]).not.toContain("You leave");
    expect(
      needsOf(facts(SAT, [22])).find(({ title }) => title.startsWith("You")),
    ).toMatchObject({
      title: "You leave tomorrow at 11 AM",
      line: "2 to pack tonight, 5 go in last",
      button: "Get ready",
    });
    expect(needsOf(facts(SUN, [10, 30]))[0]).toMatchObject({
      title: "Leaving Pine Lodge",
      line: "Out by 11 AM",
      button: "Last look",
      first: true,
    });
    const done = facts(SUN, [10, 15]);
    done.leavings = done.leavings.map((one) => ({ ...one, done: true }));
    expect(titles(done)).toEqual(["Pick an outfit for brunch"]);
  });

  it("asks whether they are out of the room before the last look at it", () => {
    const today = facts(SUN, [11, 10]);
    const [question] = pileOf(needsOf(today), {}, SUN);
    expect(question).toMatchObject({
      title: "Checked out?",
      line: "Pine Lodge, out by 11 AM",
      button: "Yes",
      once: "Not yet",
      act: { does: "say", step: "check-out", day: SUN },
    });
    const pile = (given: NeedFacts, aside = {}) =>
      pileOf(needsOf(given), aside, SUN).map(({ title }) => title);
    // One card about it at a time.
    expect(pile(today)[0]).toBe("Checked out?");
    expect(pile(today)).not.toContain("Leaving Pine Lodge");
    const notYet = setAside({}, question.id, { today: SUN, gone: true });
    expect(pile(today, notYet)[0]).toBe("Leaving Pine Lodge");
    const step = "check-out";
    const said = [{ leave_on: SUN, plan_id: lodge.id, step }];
    expect(pile(facts(SUN, [11, 10], { said }))[0]).toBe(
      "Nothing left behind?",
    );
  });

  it("has the stay's note at hand once they are checked in", () => {
    const step = "check-in";
    const said = [{ leave_on: FRI, plan_id: lodge.id, step }];
    const given = (notes: string | null) => {
      const today = facts(FRI, [16], { said });
      const plans = [drive, { ...lodge, notes }, dinner, brunch];
      return { ...today, who: { ...today.who, plans } };
    };
    expect(titles(given(null))).not.toContain("Your note for Pine Lodge");
    expect(needsOf(given("Room 12\nWi-Fi: snowday "))[0]).toMatchObject({
      title: "Your note for Pine Lodge",
      line: "Room 12, Wi-Fi: snowday",
      once: "Got it",
    });
  });

  describe("with location on", () => {
    // Ten kilometres apart, twelve minutes by the road that was looked up.
    const inn = { ...lodge, lat: 44, lon: -72.7, located_as: "Pine Lodge" };
    const table = { ...dinner, lat: 44.09, lon: -72.7, located_as: "Dinner" };
    const at = (lat: number, moving = false) => ({
      lat,
      lon: -72.7,
      accuracy: 30,
      moving,
    });
    const given = (time: [number, number?], here: NeedFacts["here"]) => {
      const today = facts(SAT, time, { here, looks: {} });
      const { next } = today.where;
      return {
        ...today,
        where: { ...today.where, next: next && { ...next, plan: table } },
        who: { ...today.who, plans: [drive, inn, table, brunch] },
      };
    };

    it("says it is time to go while they are still at the hotel", () => {
      expect(titles(given([19, 20], null))[0]).not.toBe("Time to go");
      expect(needsOf(given([19, 20], at(44)))[0]).toMatchObject({
        title: "Time to go",
        line: "12 min to Harrison's",
        first: true,
      });
      // On the road, or most of the way there.
      expect(titles(given([19, 20], at(44, true)))[0]).not.toBe("Time to go");
      expect(titles(given([19, 20], at(44.05)))[0]).not.toBe("Time to go");
    });
    it("says to leave sooner when they are farther away than planned", () => {
      const [need] = needsOf(given([18], at(43.6)));
      expect(need.title).toBe("Leave by 6:10 PM");
      expect(need.line).toBe("About 1 hr 12 min from here to Harrison's");
    });
    it("is silent about the way once they are there", () => {
      expect(titles(given([19], at(44))).join()).toContain("Leave by");
      expect(titles(given([19], at(44.09))).join()).not.toContain("Leave by");
    });
    it("doesn't send them back to a room they left", () => {
      const said = [{ leave_on: SUN, plan_id: lodge.id, step: "check-out" }];
      const today = facts(SUN, [11, 10], { said });
      const who = { ...today.who, plans: [drive, inn, table, brunch] };
      expect(titles({ ...today, who, here: at(44) })).toContain(
        "Nothing left behind?",
      );
      expect(titles({ ...today, who, here: at(44.09) })).not.toContain(
        "Nothing left behind?",
      );
    });
    it("is offered once they answered a question, never before", () => {
      const said = [{ leave_on: FRI, plan_id: lodge.id, step: "check-in" }];
      const canLocate = true;
      const offered = "Mark arrivals by itself?";
      expect(titles(facts(FRI, [16], { canLocate }))).not.toContain(offered);
      expect(titles(facts(FRI, [16], { said }))).not.toContain(offered);
      expect(titles(facts(FRI, [16], { said, canLocate }))).toContain(offered);
    });
  });

  it("shows to-dos due soon, and on the trip none from before it", () => {
    const todos = [
      todo("Book the spa", SAT),
      todo("Buy ski wax", "2026-12-31"),
      todo("Some day", null),
      todo("Theirs", SAT, { person_id: "them" }),
      todo("Did it", SAT, { done: true }),
    ];
    expect(titles(facts("2026-12-31", [9], { todos, looks: {} }))).toEqual([
      "Buy ski wax",
      "Book the spa",
      "Pick an outfit for brunch",
    ]);
    const onTrip = titles(facts(SAT, [9], { todos, looks: {} }));
    expect(onTrip).toContain("Book the spa");
    expect(onTrip).not.toContain("Buy ski wax");
  });

  it("counts things to check only before the trip", () => {
    expect(titles(facts("2026-12-01", [9], { checks: 1 }))).toEqual([
      "1 thing to check",
    ]);
    expect(titles(facts(FRI, [6], { checks: 3 })).join()).not.toContain(
      "check",
    );
  });

  it("asks for a place before everything else", () => {
    expect(titles(facts(SAT, [19], { hasPlace: false }))[0]).toBe(
      "Where are you going?",
    );
  });

  it("warns of weather only when it is likely and the trip is on", () => {
    const weather = {
      kind: "snow" as const,
      likely: true,
      code: 73,
      text: "Snow likely from 4 PM",
      detail: null,
    };
    expect(titles(facts(SAT, [15], { weather }))[0]).toBe(weather.text);
    expect(
      titles(facts(SAT, [15], { weather: { ...weather, likely: false } })),
    ).not.toContain(weather.text);
    expect(titles(facts("2026-12-30", [15], { weather }))).not.toContain(
      weather.text,
    );
  });

  it("keeps to what can't wait on a phone, where one plan is in front", () => {
    const onPhone = (given: NeedFacts) =>
      needsOf(given, true).map(({ title }) => title);
    const todos = [todo("Book the spa", SAT)];
    expect(onPhone(facts(SAT, [12], { todos }))).toEqual([]);
    expect(onPhone(facts(SAT, [17, 30], { todos }))).toEqual([]);
    expect(onPhone(facts(SAT, [18, 45], { todos }))[0]).toBe(
      "Leave by 7:10 PM",
    );
    expect(onPhone(facts(SUN, [10, 30]))[0]).toBe("Leaving Pine Lodge");
    expect(onPhone(facts("2026-12-01", [9], { checks: 3 }))).toEqual([]);
  });

  it("has nothing after the trip", () => {
    expect(
      needsOf(facts("2027-01-04", [9], { hasPlace: false, checks: 2 })),
    ).toEqual([]);
  });
});

describe("the pile", () => {
  const needs = needsOf(facts(SAT, [12]));
  const ids = needs.map(({ id }) => id);

  it("puts a card set aside at the back, until tomorrow", () => {
    let aside = setAside({}, ids[0], { today: SAT, gone: false });
    expect(pileOf(needs, aside, SAT).map(({ id }) => id)).toEqual([
      ids[1],
      ids[2],
      ids[0],
    ]);
    aside = setAside(aside, ids[1], { today: SAT, gone: false });
    expect(pileOf(needs, aside, SAT).map(({ id }) => id)).toEqual([
      ids[2],
      ids[0],
      ids[1],
    ]);
    expect(pileOf(needs, aside, SUN)).toEqual(needs);
    expect(
      Object.keys(setAside(aside, "x", { today: SUN, gone: false })),
    ).toEqual(["x"]);
  });

  it("hides the only card until tomorrow", () => {
    const aside = setAside({}, ids[0], { today: SAT, gone: true });
    expect(pileOf(needs.slice(0, 1), aside, SAT)).toEqual([]);
    expect(pileOf(needs.slice(0, 1), aside, SUN)).toHaveLength(1);
  });
});

describe("the cards before her", () => {
  const card = (id: string) => ({ ...needsOf(facts(SAT, [12]))[0], id });
  const round = (
    pile: string,
    begun: readonly string[],
    aside = {},
    undone: readonly string[] = [],
  ) => {
    const { cards, begun: next } = roundOf(
      pile.split("").map((id) => ({ ...card(id), follows: id !== "x" })),
      begun,
      aside,
      SAT,
      undone,
    );
    return [cards.map(({ id }) => id).join(""), next.join("")];
  };

  it("counts three down to none before the next come up", () => {
    expect(round("abcde", [])).toEqual(["abc", "abc"]);
    expect(round("bcde", ["a", "b", "c"])).toEqual(["bc", "abc"]);
    expect(round("cde", ["a", "b", "c"])).toEqual(["c", "abc"]);
    expect(round("de", ["a", "b", "c"])).toEqual(["de", "de"]);
  });

  it("keeps the next plan's things back until then, however soon they are", () => {
    expect(round("fghc", ["a", "b", "c"])).toEqual(["c", "abc"]);
    expect(round("fgh", ["a", "b", "c"])).toEqual(["fgh", "fgh"]);
  });

  it("lets something sooner in, and what is put off out", () => {
    expect(round("xbcde", ["a", "b", "c"])).toEqual(["xbc", "abc"]);
    const aside = setAside({}, "b", { today: SAT, gone: false });
    expect(round("cdeb", ["a", "b", "c"], aside)).toEqual(["c", "abc"]);
    expect(round("b", ["a", "b", "c"], aside)).toEqual(["b", "b"]);
  });

  it("brings back what is taken back, also once the next have come up", () => {
    // The last two of three were packed, "2 packed", and then: Undo.
    expect(round("def", ["a", "b", "c"])).toEqual(["def", "def"]);
    const was = ["a", "b", "c"];
    expect(round("bcdef", ["d", "e", "f"], {}, was)).toEqual(["bc", "abc"]);
    // Not there again yet, so the others stay for now.
    expect(round("def", ["d", "e", "f"], {}, was)).toEqual(["def", "def"]);
    // One for later than all that came up since.
    expect(round("defc", ["d", "e", "f"], {}, was)).toEqual(["c", "abc"]);
  });
});

describe("theThing", () => {
  it("lowers the first letter of a plain word and leaves a name alone", () => {
    expect(theThing("Gold necklace")).toBe("the gold necklace");
    expect(theThing("Long wool coat")).toBe("the long wool coat");
    expect(theThing("Boots")).toBe("the boots");
    expect(theThing("Levi's 501")).toBe("the Levi's 501");
    expect(theThing("3 pairs of socks")).toBe("3 pairs of socks");
  });
});
