import { describe, expect, it } from "vitest";
import type { OutfitView } from "@/features/outfits/queries";
import type { Activity, PackingItem } from "@/lib/database.types";
import { dayReadiness } from "./readiness";

const activity = (
  id: string,
  day: string,
  start_time: string | null,
  status: Activity["status"] = "planned",
) =>
  ({
    id,
    title: id,
    day,
    start_time,
    status,
    created_at: id,
  }) as Activity;

const piece = (id: string, packed: boolean) =>
  ({ id, name: id, packed }) as PackingItem;

const outfit = (
  id: string,
  pieces: PackingItem[],
  plans: Activity[],
): OutfitView =>
  ({ id, name: id, person_id: null, pieces, plans }) as OutfitView;

describe("dayReadiness", () => {
  const dinner = activity("dinner", "2027-01-01", "19:00:00");
  const walk = activity("walk", "2027-01-01", null);
  const ski = activity("ski", "2027-01-02", "10:00:00");
  const maybe = activity("sleigh", "2027-01-02", null, "idea");
  const dropped = activity("museum", "2027-01-02", "11:00:00", "skipped");
  const boots = piece("boots", false);
  const dress = piece("dress", true);
  const goggles = piece("goggles", false);
  const days = dayReadiness(
    ["2027-01-01", "2027-01-02", "2027-01-03"],
    [walk, ski, dinner, maybe, dropped],
    [
      outfit("evening", [dress, boots], [dinner]),
      outfit("snow", [goggles, boots], [ski]),
      outfit("spare", [boots], [dinner]),
    ],
  );

  it("lists each day's firm plans in order, timed ones first", () => {
    expect(days.map((day) => day.plans.map((plan) => plan.id))).toEqual([
      ["dinner", "walk"],
      ["ski"],
      [],
    ]);
  });

  it("counts the plans that have an outfit", () => {
    expect(days.map((day) => day.dressed)).toEqual([1, 1, 0]);
  });

  it("counts a piece once even when two outfits share it", () => {
    expect(days[0]).toMatchObject({ pieces: 2, toPack: 1 });
    expect(days[1]).toMatchObject({ pieces: 2, toPack: 2 });
    expect(days[2]).toMatchObject({ pieces: 0, toPack: 0 });
  });

  it("puts the pieces still to pack first", () => {
    const [evening] = days[0].plans[0].outfits;
    expect(evening.pieces.map((p) => p.id)).toEqual(["boots", "dress"]);
  });
});
