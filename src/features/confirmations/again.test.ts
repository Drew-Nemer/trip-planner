import { describe, expect, it } from "vitest";
import { fillIn, sameBooking, type There, wasAt } from "./again";

const dinner: There = {
  title: "Dinner with everyone",
  category: "food",
  day: "2027-01-02",
  start_time: "19:00:00",
  end_time: null,
  end_day: null,
  location: "12 Example Street",
  confirmation: "ABC123",
  phone: null,
  url: null,
  entry: null,
  entry_ready: false,
  notes: "Ask for the table by the window",
  cancel_day: null,
  cancel_time: null,
};
const email = {
  ...dinner,
  title: "The Example Grill",
  start_time: "19:30",
  location: null,
  phone: "555 0100",
  notes: null,
};
const train = {
  confirmation: "XYZ789",
  day: "2027-01-01",
  category: "travel" as const,
  title: "Train north",
  start_time: "09:05",
};

describe("fillIn", () => {
  it("keeps what she typed and fills in what was empty", () => {
    const next = fillIn(dinner, email);
    expect(next.title).toBe("Dinner with everyone");
    expect(next.location).toBe("12 Example Street");
    expect(next.notes).toBe("Ask for the table by the window");
    expect(next.phone).toBe("555 0100");
  });

  it("takes a new time, and keeps the old one when none is given", () => {
    expect(fillIn(dinner, email).start_time).toBe("19:30");
    expect(fillIn(dinner, { ...email, start_time: null }).start_time).toBe(
      "19:00:00",
    );
  });

  it("takes a new day to cancel by together with its hour, or keeps both", () => {
    const known = {
      ...dinner,
      cancel_day: "2026-12-30",
      cancel_time: "16:00:00",
    };
    expect(fillIn(known, email)).toMatchObject({
      cancel_day: "2026-12-30",
      cancel_time: "16:00:00",
    });
    const moved = { ...email, cancel_day: "2026-12-31", cancel_time: null };
    expect(fillIn(known, moved)).toMatchObject({
      cancel_day: "2026-12-31",
      cancel_time: null,
    });
  });

  it("never unticks a ticket she has in hand", () => {
    const ready = { ...dinner, entry: "Ticket", entry_ready: true };
    expect(fillIn(ready, email)).toMatchObject({
      entry: "Ticket",
      entry_ready: true,
    });
  });
});

describe("sameBooking", () => {
  it("knows a booking whose name she changed or whose time moved", () => {
    expect(sameBooking(dinner, email)).toBe(true);
    expect(sameBooking(train, { ...train, start_time: "09:20" })).toBe(true);
  });

  it("keeps the way back apart from the way there on one number", () => {
    const back = { ...train, title: "Train south", start_time: "18:40" };
    expect(sameBooking(train, back)).toBe(false);
  });

  it("never matches two plans without a number", () => {
    const none = { ...dinner, confirmation: null };
    expect(sameBooking(none, none)).toBe(false);
  });
});

describe("wasAt", () => {
  it("gives the time before, only when it moved", () => {
    expect(wasAt(dinner, email)).toBe("19:00");
    expect(wasAt(dinner, { start_time: "19:00" })).toBeNull();
    expect(wasAt(dinner, { start_time: null })).toBeNull();
  });
});
