import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { type Look, type Stop, stopsOf } from "@/features/board/stops";
import { buildItinerary } from "@/features/itinerary/days";
import type { Activity } from "@/lib/database.types";
import { DayPage, isUndressed } from "./day-page";
import { shapeOf } from "./land";
import { frontOf, leadOf, momentOf } from "./moments";

vi.mock("server-only", () => ({}));
vi.mock("@/features/plan-panel/panel-host", () => ({
  useOpenPlan: () => () => {},
}));
vi.mock("@/features/outfits/to-look", () => ({ ToLook: () => null }));

const trip = { start_date: "2027-02-05", end_date: "2027-02-07" };
const SATURDAY = "2027-02-06";

const plan = (hour: number, over: Partial<Activity> = {}) =>
  ({
    id: `at ${hour}`,
    title: `Plan at ${hour}`,
    category: "activity",
    status: "planned",
    day: SATURDAY,
    start_time: `${hour}:00:00`,
    end_time: null,
    end_day: null,
    location: null,
    travel_mode: null,
    created_at: "2026-12-01T00:00:00Z",
    ...over,
  }) as Activity;

/** Saturday's page. */
function pageOf(plans: Activity[], isWide: boolean) {
  const stops =
    stopsOf(buildItinerary(trip, plans), [], null).find(
      ({ day }) => day === SATURDAY,
    )?.stops ?? [];
  const day = { day: SATURDAY, stops, tonight: null };
  const facts = { trip, plans, timings: new Map() };
  const moment = momentOf(day, null, facts);
  const lead = leadOf(SATURDAY, moment, null);
  const links = {
    plan: "/s/key/t/trip",
    outfits: "/outfits",
    packing: "/pack",
  };
  return renderToStaticMarkup(
    <DayPage
      day={day}
      index={1}
      moment={moment}
      front={lead && frontOf(stops, lead, null, facts)}
      row={stops.map((stop) => ({ stop, over: false, toPack: 0 }))}
      shape={shapeOf({
        before: moment.before.length,
        heading: moment.heading !== null,
        after: moment.after.length,
        over: moment.over,
      })}
      stand={{ x: 0, y: 0 } as ComponentProps<typeof DayPage>["stand"]}
      path={null}
      now={null}
      leaving={trip.start_date}
      hasSnow={false}
      fact=""
      looks={{}}
      who={{
        id: "maya",
        name: "Maya",
        figure: undefined,
        days: [day],
        plans,
        bag: { leg: "out", things: [] },
        links,
      }}
      bag={{ packed: 0, total: 0 }}
      bagOnWide={false}
      late={null}
      isWide={isWide}
      isHere
      isAway={false}
      onFront={() => {}}
      onDress={() => false}
    />,
  );
}

/** Where the links on it lead that open the list of plans. */
const linksOn = (plans: Activity[]) =>
  [...pageOf(plans, true).matchAll(/href="(\/s\/key[^"]*)"/g)].map(
    ([, href]) => href,
  );

describe("from one day to the list of its plans", () => {
  it("opens on that day behind the count of the other plans", () => {
    const links = linksOn([8, 10, 12, 14, 16, 18, 20].map((at) => plan(at)));
    expect(links.length).toBeGreaterThan(0);
    expect(new Set(links)).toEqual(new Set([`/s/key/t/trip?day=${SATURDAY}`]));
  });

  it("opens on that day behind its ideas", () => {
    const ideas = [plan(10, { status: "idea" })];
    expect(linksOn(ideas)).toEqual([`/s/key/t/trip?day=${SATURDAY}`]);
  });
});

describe("the row of a day's plans on a phone", () => {
  /** What the row says, one plan after the other, the one in front marked. */
  const rowOn = (plans: Activity[]) =>
    [
      ...(pageOf(plans, false)
        .split("data-row")[1]
        ?.matchAll(/<button[^>]*>/g) ?? []),
    ].map(([button]) => {
      const label = /aria-label="([^"]*)"/.exec(button)?.[1];
      return button.includes('aria-current="true"') ? `[${label}]` : label;
    });

  it("has every plan of a long day, and one in front", () => {
    const hours = [8, 10, 12, 14, 16, 18, 20];
    const row = rowOn(hours.map((at) => plan(at)));
    expect(row).toHaveLength(7);
    expect(row[0]).toBe("[Plan at 8, 8 AM]");
    expect(row[6]).toBe("Plan at 20, 8 PM");
  });

  it("says what is only an idea and what was called off", () => {
    const row = rowOn([
      plan(8),
      plan(10, { status: "idea" }),
      plan(12, { status: "skipped" }),
    ]);
    expect(row[1]).toBe("Plan at 10, 10 AM, not decided yet");
    expect(row[2]).toBe("Skipped: Plan at 12, 12 PM");
  });

  it("begins with a place for a plan while nothing is decided", () => {
    expect(rowOn([])).toEqual(["Add a plan on Saturday"]);
    expect(rowOn([plan(10, { status: "idea" })])).toEqual([
      "Add a plan on Saturday",
      "Plan at 10, 10 AM, not decided yet",
    ]);
  });
});

describe("her outline, while nothing is chosen to wear", () => {
  const stopOf = (over: Partial<Activity>, outfit: string | null = null) => {
    const one = plan(19, over);
    return { id: one.id, day: SATURDAY, plan: one, outfit } as Stop;
  };
  const look = (...names: string[]) =>
    ({ name: "Dinner", pieces: names.map((name) => ({ name })) }) as Look;
  const facts = { plans: [], now: null };
  const dinner = { title: "Dinner", category: "food" } as const;

  it("is there for a plan that asks for an outfit", () => {
    expect(isUndressed(stopOf(dinner), undefined, facts)).toBe(true);
    expect(isUndressed(stopOf(dinner, "empty"), look(), facts)).toBe(true);
  });
  it("goes once she has something on", () => {
    expect(isUndressed(stopOf(dinner, "a"), look("Dress"), facts)).toBe(false);
  });
  it("never shows for a plan that needs none, or without a plan", () => {
    const nap = { title: "Nap", category: "downtime" } as const;
    expect(isUndressed(stopOf(nap), undefined, facts)).toBe(false);
    expect(isUndressed(undefined, undefined, facts)).toBe(false);
  });
  it("is gone when the plan is over", () => {
    const now = { today: "2027-02-07", minutes: 600 } as never;
    const stop = stopOf(dinner);
    const over = { plans: [stop.plan], now };
    expect(isUndressed(stop, undefined, over)).toBe(false);
  });
});
