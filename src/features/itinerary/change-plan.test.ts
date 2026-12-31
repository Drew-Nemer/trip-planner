import { describe, expect, it } from "vitest";
import {
  cameBackAs,
  changedWords,
  clashWith,
  endedBy,
  type PlanChange,
  type PlanFields,
  puttingBack,
  settle,
  takingBack,
  wasBefore,
} from "./change-plan";

const trip = { start_date: "2027-01-01", end_date: "2027-01-03" };

const dinner: PlanFields = {
  title: "Harrison's",
  category: "food",
  status: "planned",
  day: "2027-01-02",
  start_time: "19:30:00",
  end_time: "21:30:00",
  end_day: null,
  location: null,
  arrives_at: null,
  goes_to: null,
  url: null,
  phone: null,
  confirmation: null,
  entry: null,
  entry_ready: false,
  cancel_day: null,
  cancel_time: null,
  notes: null,
  travel_mode: null,
  travel_minutes: null,
  spare_minutes: null,
  leave_at: null,
  goers: null,
  place_at: null,
  skipped_from: null,
  on_shelf: false,
};
const stay: PlanFields = {
  ...dinner,
  title: "Fieldstone Lodge",
  category: "lodging",
  status: "booked",
  day: "2027-01-01",
  start_time: "15:00:00",
  end_time: "11:30:00",
  end_day: "2027-01-03",
};

const sets = (plan: PlanFields, change: PlanChange) => {
  const settled = settle(plan, change, trip);
  return settled.ok ? settled.set : settled.error;
};

describe("settle, times", () => {
  it("takes the end along with the start", () => {
    expect(sets(dinner, { start_time: "20:00" })).toEqual({
      start_time: "20:00",
      end_time: "22:00",
    });
  });

  it("takes a typed leave time along too", () => {
    expect(
      sets({ ...dinner, leave_at: "19:10:00" }, { start_time: "18:30" }),
    ).toEqual({ start_time: "18:30", end_time: "20:30", leave_at: "18:10" });
  });

  it("lets a late plan end after midnight, also when it moves there", () => {
    expect(sets(dinner, { end_time: "00:30" })).toEqual({ end_time: "00:30" });
    expect(sets(dinner, { start_time: "23:00" })).toEqual({
      start_time: "23:00",
      end_time: "01:00",
    });
  });

  it("refuses an end before the start", () => {
    expect(sets(dinner, { end_time: "18:00" })).toBe(
      "It can’t end before it starts.",
    );
    expect(sets(dinner, { end_time: "19:30" })).toBe(
      "It can’t end the minute it starts.",
    );
    expect(sets({ ...dinner, start_time: null }, { end_time: "18:00" })).toBe(
      "Say when it starts first.",
    );
  });

  it("allows a sleeper train its night", () => {
    const train: PlanFields = {
      ...dinner,
      category: "travel",
      start_time: "20:00:00",
      end_time: null,
    };
    expect(sets(train, { end_time: "14:30" })).toEqual({ end_time: "14:30" });
    expect(sets(train, { end_time: "19:00" })).toBe(
      "It can’t end before it starts.",
    );
  });

  it("drops the end when there is no start any more", () => {
    expect(sets(dinner, { start_time: null })).toEqual({
      start_time: null,
      end_time: null,
    });
  });

  it("lets a journey have only the hour it gets in", () => {
    const coach: PlanFields = {
      ...dinner,
      title: "Coach to the valley",
      category: "travel",
      start_time: null,
      end_time: null,
    };
    expect(sets(coach, { end_time: "14:40" })).toEqual({ end_time: "14:40" });
    expect(sets({ ...dinner, start_time: null }, { end_time: "21:00" })).toBe(
      "Say when it starts first.",
    );
    const known = { ...coach, end_time: "14:40:00" };
    // Another hour to get in, and then the hour it leaves.
    expect(sets(known, { end_time: "15:10" })).toEqual({ end_time: "15:10" });
    expect(sets(known, { start_time: "09:15" })).toMatchObject({
      start_time: "09:15",
    });
    expect(sets(known, { start_time: "09:15" })).not.toHaveProperty("end_time");
    expect(sets(known, { start_time: "14:40" })).toBe(
      "It can’t end the minute it starts.",
    );
    // What has nothing to do with its times is not asked about them.
    expect(sets(known, { title: "Bus to the valley" })).toEqual({
      title: "Bus to the valley",
    });
  });

  it("refuses leaving after it starts", () => {
    expect(sets(dinner, { leave_at: "19:45" })).toBe("That’s after it starts.");
  });

  it("gives a plan that had only an order a real time", () => {
    const loose = {
      ...dinner,
      start_time: null,
      end_time: null,
      place_at: 900,
    };
    expect(sets(loose, { start_time: "15:30" })).toEqual({
      start_time: "15:30",
      place_at: null,
    });
  });
});

describe("settle, days", () => {
  it("keeps to the trip, with a day on either side", () => {
    expect(sets(dinner, { day: "2027-01-03" })).toEqual({ day: "2027-01-03" });
    expect(sets(dinner, { day: "2026-12-31" })).toEqual({ day: "2026-12-31" });
    expect(sets(dinner, { day: "2027-01-05" })).toBe(
      "That day isn’t part of this trip.",
    );
  });

  it("leaves a day that is already far off alone", () => {
    const early = { ...dinner, day: "2026-12-20" };
    expect(sets(early, { day: "2026-12-20", title: "Dinner" })).toEqual({
      title: "Dinner",
    });
  });

  it("keeps the nights of a stay that moves", () => {
    expect(sets(stay, { day: "2027-01-02" })).toEqual({
      day: "2027-01-02",
      end_day: "2027-01-04",
    });
  });

  it("wants check-out after check-in", () => {
    expect(sets(stay, { end_day: "2027-01-01" })).toBe(
      "Check-out has to be after check-in.",
    );
    // A check-out before the hour of check-in is how it should be.
    expect(sets(stay, { end_time: "10:00" })).toEqual({ end_time: "10:00" });
  });
});

describe("settle, bookings and status", () => {
  it("makes a plan booked by its first booking number", () => {
    expect(sets(dinner, { confirmation: "K7P2QM" })).toEqual({
      confirmation: "K7P2QM",
      status: "booked",
    });
    expect(
      sets(
        { ...dinner, confirmation: "OLD", status: "planned" },
        { confirmation: "NEW" },
      ),
    ).toEqual({ confirmation: "NEW" });
  });

  it("has what a booked plan needs, until told otherwise", () => {
    const booked: PlanFields = { ...dinner, status: "booked" };
    expect(sets(booked, { entry: "Table for 2" })).toEqual({
      entry: "Table for 2",
      entry_ready: true,
    });
    expect(sets(dinner, { entry: "Lift ticket" })).toEqual({
      entry: "Lift ticket",
    });
    expect(
      sets({ ...booked, entry: "Pass", entry_ready: true }, { entry: null }),
    ).toEqual({ entry: null, entry_ready: false });
  });

  it("remembers what a skipped plan was", () => {
    const booked: PlanFields = { ...dinner, status: "booked" };
    expect(sets(booked, { status: "skipped" })).toEqual({
      status: "skipped",
      skipped_from: "booked",
    });
    const skipped: PlanFields = {
      ...dinner,
      status: "skipped",
      skipped_from: "booked",
    };
    expect(cameBackAs(skipped)).toBe("booked");
    expect(sets(skipped, { status: cameBackAs(skipped) })).toEqual({
      status: "booked",
      skipped_from: null,
    });
    expect(cameBackAs({ skipped_from: null, confirmation: null })).toBe(
      "planned",
    );
  });

  it("keeps a name", () => {
    expect(sets(dinner, { title: "  " })).toBe("It needs a name.");
  });

  it("forgets how long the old way took", () => {
    expect(
      sets(
        { ...dinner, travel_mode: "drive", travel_minutes: 20 },
        { travel_mode: "walk" },
      ),
    ).toEqual({ travel_mode: "walk", travel_minutes: null });
  });

  it("turns into a stay for a night, and back", () => {
    expect(sets(dinner, { category: "lodging" })).toEqual({
      category: "lodging",
      end_day: "2027-01-03",
      end_time: null,
    });
    expect(sets(stay, { category: "activity" })).toEqual({
      category: "activity",
      end_day: null,
      end_time: null,
    });
  });
});

describe("putting back", () => {
  it("remembers only what changed", () => {
    const settled = settle(dinner, { start_time: "20:00" }, trip);
    expect(settled.ok && wasBefore(dinner, settled.set)).toEqual({
      start_time: "19:30:00",
      end_time: "21:30:00",
    });
  });
});

describe("puttingBack", () => {
  const { title, start_time } = dinner;
  const renamed = { id: "a", was: { title }, is: { title: "Supper" } };
  const later = {
    id: "a",
    was: { start_time, end_time: "21:30:00" },
    is: { start_time: "20:00", end_time: "22:00" },
  };
  const now = {
    ...dinner,
    title: "Supper",
    start_time: "20:00:00",
    end_time: "22:00:00",
  };

  it("goes back to before the first of several changes", () => {
    const again = { id: "a", was: { title: "Supper" }, is: { title: "Tapas" } };
    expect(
      puttingBack({ ...now, title: "Tapas" }, [renamed, later, again]),
    ).toEqual({
      set: { title, start_time, end_time: "21:30:00" },
      stays: null,
    });
  });

  it("leaves what somebody changed since, with all that goes with it", () => {
    const moved = { ...now, start_time: "18:00:00" };
    expect(puttingBack(moved, [renamed, later])).toEqual({
      set: { title },
      stays: "plan",
    });
  });

  it("goes back to what somebody else said between two changes", () => {
    const after = { id: "a", was: { title: "Pizza" }, is: { title: "Pasta" } };
    expect(
      puttingBack({ ...dinner, title: "Pasta" }, [renamed, after]),
    ).toEqual({ set: { title: "Pizza" }, stays: "plan" });
  });

  it("never ends a stay before it begins", () => {
    const inn = { ...dinner, category: "lodging", day: "2027-01-01" } as const;
    const moved = {
      id: "a",
      was: { day: "2027-01-03" },
      is: { day: "2027-01-01" },
    };
    expect(puttingBack({ ...inn, end_day: "2027-01-02" }, [moved])).toEqual({
      set: {},
      stays: "plan",
    });
  });

  it("is done when it was undone already", () => {
    expect(
      puttingBack({ ...dinner, end_time: "21:30:00" }, [renamed, later]),
    ).toEqual({ set: {}, stays: null });
  });

  it("puts everything back for an app from before", () => {
    const old = [{ id: "a", was: { title: "Brunch" } }];
    expect(puttingBack(now, old)).toEqual({
      set: { title: "Brunch" },
      stays: null,
    });
  });
});

describe("takingBack", () => {
  const set = { confirmation: "AB12", status: "booked" } as const;

  it("puts back what was there before", () => {
    expect(takingBack({ ...dinner, ...set }, set, dinner)).toEqual({
      confirmation: null,
      status: "planned",
    });
  });

  it("leaves what was changed once more since then", () => {
    const now = { ...dinner, ...set, confirmation: "CD34", notes: "Window" };
    expect(takingBack(now, set, dinner)).toEqual({ status: "planned" });
  });
});

describe("endedBy", () => {
  const lodge = {
    id: "lodge",
    category: "lodging",
    status: "booked",
    day: "2027-01-01",
    end_day: "2027-01-03",
    on_shelf: false,
  } as const;

  it("ends the stay that would still be going on", () => {
    const inn = { id: "inn", status: "planned", day: "2027-01-02" } as const;
    expect(endedBy(inn, [lodge])).toEqual([lodge]);
  });

  it("leaves one alone that is over by then, or starts that day", () => {
    const at = (day: string) =>
      endedBy({ id: "inn", status: "planned", day }, [lodge]);
    expect(at("2027-01-03")).toEqual([]);
    expect(at("2027-01-01")).toEqual([]);
  });

  it("lets a maybe change nothing", () => {
    expect(
      endedBy({ id: "inn", status: "idea", day: "2027-01-02" }, [lodge]),
    ).toEqual([]);
  });
});

describe("clashWith", () => {
  const at = (
    id: string,
    start_time: string,
    end_time: string | null,
    goers: string[] | null = null,
  ) => ({ ...dinner, id, start_time, end_time, goers, on_shelf: false });
  const show = at("show", "21:00", "23:00");

  it("finds what is on at the same time", () => {
    expect(clashWith(at("plan", "19:30", "21:30"), [show])?.id).toBe("show");
    expect(clashWith(at("plan", "19:30", "21:00"), [show])).toBeNull();
  });

  it("sees past midnight", () => {
    const late = at("late", "22:30", "00:30");
    expect(clashWith(at("plan", "23:30", "01:00"), [late])?.id).toBe("late");
  });

  it("lets two people do two things at once", () => {
    const hers = at("hers", "19:00", "22:00", ["maya"]);
    expect(clashWith({ ...show, goers: ["june"] }, [hers])).toBeNull();
    expect(clashWith(show, [hers])?.id).toBe("hers");
  });

  it("takes someone else's word for who goes", () => {
    const plan = at("plan", "21:30", "22:30");
    expect(clashWith(plan, [show], () => true)).toBeNull();
    expect(clashWith(plan, [show], () => false)?.id).toBe("show");
  });

  it("guesses at nothing without an end, or for a maybe", () => {
    expect(clashWith(at("plan", "21:30", null), [show])).toBeNull();
    const maybe = { ...show, id: "maybe", status: "idea" as const };
    expect(clashWith(at("plan", "21:30", "22:00"), [maybe])).toBeNull();
  });
});

describe("changedWords", () => {
  const none = { clash: null, ended: [] };

  it("says where a plan went, and what that did not change", () => {
    const moved = { ...dinner, day: "2027-01-03" };
    expect(changedWords(dinner, moved, none)).toBe("Moved to Sunday, 7:30 PM");
    expect(
      changedWords({ ...dinner, status: "booked" }, moved, {
        clash: "Night skiing",
        ended: [],
      }),
    ).toBe(
      "Moved to Sunday, 7:30 PM. The booking itself isn’t changed. Overlaps Night skiing",
    );
  });

  it("says only the time when the day stays", () => {
    const loose = { ...dinner, start_time: null };
    expect(changedWords(loose, dinner, none)).toBe("Now at 7:30 PM");
    expect(changedWords(dinner, loose, none)).toBe("No set time now");
    expect(changedWords(dinner, { ...dinner, start_time: "20:00" }, none)).toBe(
      "Moved to 8 PM",
    );
  });

  it("says the part of the day where there is no more than that", () => {
    const evening = { ...dinner, start_time: null, place_at: 20.5 * 60 };
    const lunch = { ...evening, place_at: 12.5 * 60 };
    const sunday = { day: "2027-01-03" };
    expect(changedWords(dinner, evening, none)).toBe("Now in the evening");
    expect(changedWords(evening, lunch, none)).toBe("Now around lunch");
    expect(changedWords(dinner, { ...evening, ...sunday }, none)).toBe(
      "Moved to Sunday evening",
    );
    expect(changedWords(dinner, { ...lunch, ...sunday }, none)).toBe(
      "Moved to Sunday, around lunch",
    );
  });

  it("names the one thing that was changed", () => {
    const says = (change: Partial<PlanFields>, plan: PlanFields = dinner) =>
      changedWords(plan, { ...plan, ...change }, none);
    expect(says({ notes: "Window" })).toBe("Changed the note of Harrison's");
    expect(says({ location: null, goes_to: "stay" })).toBe(
      "Changed the place of Harrison's",
    );
    expect(says({ goers: ["maya"] })).toBe("Changed who goes to Harrison's");
    expect(says({ confirmation: "AB12", status: "booked" })).toBe(
      "Changed the booking of Harrison's",
    );
    expect(says({ travel_mode: "walk" })).toBe("Changed the way to Harrison's");
    expect(says({ title: "Dinner" })).toBe("Renamed to Dinner");
    expect(says({ end_time: "22:15" })).toBe("Ends at 10:15 PM now");
    expect(says({ end_day: "2027-01-04", end_time: "11:00" }, stay)).toBe(
      "Check-out is Monday, 11 AM now",
    );
  });

  it("names only the plan where more than one thing was changed", () => {
    const both = { ...dinner, notes: "Window", goers: ["maya"] };
    expect(changedWords(dinner, both, none)).toBe("Changed Harrison's");
  });

  it("says which stay ends sooner", () => {
    expect(
      changedWords(
        stay,
        { ...stay, day: "2027-01-02" },
        {
          clash: null,
          ended: ["Trapp Lodge"],
        },
      ),
    ).toContain("Trapp Lodge now ends Saturday");
  });
});
