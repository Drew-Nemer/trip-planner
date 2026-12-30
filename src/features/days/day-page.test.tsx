import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { stopsOf } from "@/features/board/stops";
import { buildItinerary } from "@/features/itinerary/days";
import type { Activity } from "@/lib/database.types";
import { DayPage } from "./day-page";
import { shapeOf } from "./land";
import { momentOf } from "./moments";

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

/** Where the links on Saturday's page lead that open the list of plans. */
function linksOn(plans: Activity[]) {
  const stops =
    stopsOf(buildItinerary(trip, plans), [], null).find(
      ({ day }) => day === SATURDAY,
    )?.stops ?? [];
  const day = { day: SATURDAY, stops, tonight: null };
  const moment = momentOf(day, null, { trip, plans, timings: new Map() });
  const links = {
    plan: "/s/key/t/trip",
    outfits: "/outfits",
    packing: "/pack",
  };
  const page = renderToStaticMarkup(
    <DayPage
      day={day}
      index={1}
      moment={moment}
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
      isHere
      isAway={false}
      onDress={() => false}
    />,
  );
  return [...page.matchAll(/href="(\/s\/key[^"]*)"/g)].map(([, href]) => href);
}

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
