import { describe, expect, it } from "vitest";
import {
  AREAS,
  GROUPS,
  HOW_TOS,
  helpList,
  MARKERS,
  needsTrip,
  REMINDERS,
  TOUR,
} from "./guides";

const everyGuide = [TOUR, ...HOW_TOS];
const everyStep = everyGuide.flatMap((guide) =>
  guide.steps.map((step) => ({ guide: guide.id, ...step })),
);

describe("the words of the guide", () => {
  it("gives every guide its own id", () => {
    const ids = everyGuide.map((guide) => guide.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("keeps a how-to to three steps and the tour to five", () => {
    expect(TOUR.steps.length).toBeLessThanOrEqual(5);
    for (const guide of HOW_TOS) {
      expect(guide.steps.length, guide.id).toBeGreaterThanOrEqual(1);
      expect(guide.steps.length, guide.id).toBeLessThanOrEqual(3);
    }
  });

  it("keeps every step short enough to read at a glance", () => {
    for (const step of everyStep) {
      expect(step.title.length, `${step.guide}: ${step.title}`).toBeLessThan(
        36,
      );
      expect(step.body.length, `${step.guide}: ${step.title}`).toBeLessThan(
        170,
      );
    }
  });

  it("points only at controls that are on the list of markers", () => {
    for (const step of everyStep) {
      if (step.target) expect(MARKERS).toContain(step.target);
    }
  });

  it("has no marker that nothing points at", () => {
    const used = new Set(everyStep.map((step) => step.target));
    expect(MARKERS.filter((marker) => !used.has(marker))).toEqual([]);
  });

  it("says which area a control is in, except for Help, which is everywhere", () => {
    for (const step of everyStep) {
      if (step.target && step.target !== "help") {
        expect(step.area, `${step.guide}: ${step.title}`).toBeDefined();
      }
    }
  });

  it("files every how-to under a group that Help lists", () => {
    const groups = GROUPS.map(({ group }) => group);
    for (const guide of HOW_TOS) expect(groups).toContain(guide.group);
    // Every screen has how-tos of its own to put first.
    for (const area of AREAS) {
      expect(helpList(area, true)[0].label).toBe("On this screen");
    }
  });

  it("walks the tour through Trip, Outfits and Packing, and ends back on Trip", () => {
    expect(TOUR.steps.map((step) => step.area)).toEqual([
      "trip",
      "trip",
      "outfits",
      "packing",
      "trip",
    ]);
    expect(TOUR.steps.at(-1)?.target).toBe("help");
  });
});

describe("the Help list", () => {
  it("puts the how-tos for the screen you are on first", () => {
    const [first, ...rest] = helpList("packing", true);
    expect(first.label).toBe("On this screen");
    expect(first.guides.every((guide) => guide.group === "packing")).toBe(true);
    expect(rest.map((section) => section.label)).not.toContain("Packing");
  });

  it("puts the Trip how-tos first on every look at the trip", () => {
    for (const area of ["trip", "plan", "calendar"] as const) {
      const [first] = helpList(area, true);
      expect(first.label).toBe("On this screen");
      expect(first.guides.every((guide) => guide.group === "trip")).toBe(true);
    }
  });

  it("lists every how-to exactly once", () => {
    for (const area of [...AREAS, null]) {
      const listed = helpList(area, true).flatMap((section) => section.guides);
      expect(listed.map((guide) => guide.id).sort()).toEqual(
        HOW_TOS.map((guide) => guide.id).sort(),
      );
    }
  });

  it("leaves out empty groups", () => {
    for (const section of helpList("todos", true)) {
      expect(section.guides.length).toBeGreaterThan(0);
    }
  });

  it("offers only what works anywhere when no trip is open", () => {
    const listed = helpList(null, false).flatMap((section) => section.guides);
    expect(listed.length).toBeGreaterThan(0);
    expect(listed.some(needsTrip)).toBe(false);
  });

  it("leaves out the how-tos for what the app doesn't have here", () => {
    const ids = (without?: string[]) =>
      helpList("trip", true, without).flatMap(({ guides }) =>
        guides.map(({ id }) => id),
      );
    expect(ids()).toContain(REMINDERS);
    expect(ids([REMINDERS])).not.toContain(REMINDERS);
    expect(ids([REMINDERS])).toHaveLength(ids().length - 1);
  });
});
