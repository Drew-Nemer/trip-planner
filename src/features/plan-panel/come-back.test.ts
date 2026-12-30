import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  backToPlan,
  cameFromPlan,
  leavePlan,
  pageLeft,
  planToReopen,
  wentBack,
} from "./come-back";

const PLAN = "11111111-1111-4111-8111-111111111111";

describe("coming back from an outfit", () => {
  const location = { pathname: "/plan" };
  const goes = (to: string) => {
    location.pathname = to;
  };
  const back = (to: string) => {
    wentBack(to);
    goes(to);
  };
  beforeEach(() => {
    goes("/plan");
    vi.stubGlobal("window", { location });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("opens the plan again after Back, once", () => {
    leavePlan(PLAN);
    goes("/outfits");
    pageLeft();
    back("/plan");
    expect(planToReopen()).toBe(PLAN);
    expect(planToReopen()).toBeNull();
  });

  it("opens nothing for whoever returns by the bar at the bottom", () => {
    leavePlan(PLAN);
    goes("/outfits");
    pageLeft();
    goes("/plan");
    expect(planToReopen()).toBeNull();
    back("/plan");
    expect(planToReopen()).toBeNull();
  });

  it("opens nothing on another page, and still knows the plan after it", () => {
    leavePlan(PLAN);
    goes("/outfits");
    pageLeft();
    back("/schedule");
    expect(planToReopen()).toBeNull();
    back("/plan");
    expect(planToReopen()).toBe(PLAN);
  });

  it("does nothing while the page was never left", () => {
    leavePlan(PLAN);
    back("/plan");
    expect(planToReopen()).toBeNull();
  });

  describe("by the arrow beside the outfit's name", () => {
    const traverseTo = vi.fn();
    const steps = (...paths: string[]) => {
      const entries = paths.map((path, index) => ({
        index,
        key: `step ${index}`,
        url: `https://trip.test${path}`,
      }));
      const navigation = {
        currentEntry: entries.at(-1),
        entries: () => entries,
        traverseTo,
      };
      vi.stubGlobal("window", { location, navigation });
    };
    beforeEach(() => {
      traverseTo.mockClear();
      leavePlan(PLAN);
      goes("/outfits");
      pageLeft();
    });

    it("goes to the plan's page, past what panels left behind", () => {
      steps("/", "/plan?day=2", "/outfits?look=1", "/outfits?look=1");
      expect(cameFromPlan()).toBe(true);
      expect(backToPlan()).toBe(true);
      expect(traverseTo).toHaveBeenCalledWith("step 1");
    });

    it("stays an ordinary arrow once she went on from there", () => {
      steps("/plan", "/outfits?look=1", "/outfits", "/outfits?look=2");
      expect(cameFromPlan()).toBe(false);
      expect(backToPlan()).toBe(false);
      expect(traverseTo).not.toHaveBeenCalled();
    });

    it("stays one in a browser that can't say where it has been", () => {
      expect(backToPlan()).toBe(false);
    });
  });
});
