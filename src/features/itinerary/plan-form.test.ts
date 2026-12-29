import { describe, expect, it } from "vitest";
import type { Activity } from "@/lib/database.types";
import { planForm, sameForm } from "./plan-form";

const plan: Activity = {
  id: "p",
  space_id: "s",
  trip_id: "t",
  title: "Dinner",
  category: "food",
  status: "booked",
  day: "2027-01-02",
  start_time: "19:00:00",
  end_time: null,
  end_day: null,
  location: "Main Street",
  url: null,
  phone: null,
  confirmation: "ABC123",
  cost: 80.5,
  notes: "Window table\nand candles",
  lat: 44,
  lon: -72,
  located_as: "Main Street, Stowe",
  travel_mode: "shuttle",
  travel_minutes: 20,
  leave_at: "18:30:00",
  spare_minutes: 20,
  entry: "Voucher",
  entry_ready: true,
  goers: null,
  on_shelf: false,
  place_at: null,
  arrives_at: null,
  goes_to: null,
  skipped_from: null,
  cancel_day: null,
  cancel_time: null,
  created_at: "2026-12-28T00:00:00Z",
};

describe("planForm", () => {
  it("says everything the form's fields would", () => {
    const form = Object.fromEntries(planForm(plan));
    expect(form).toMatchObject({
      title: "Dinner",
      start_time: "19:00",
      end_time: "",
      cost: "80.5",
      travel_minutes: "20",
      leave_at: "18:30",
      entry_ready: "on",
    });
    expect(form).not.toHaveProperty("lat");
  });

  it("leaves an unticked box out, as a browser does", () => {
    expect(planForm({ ...plan, entry_ready: false }).has("entry_ready")).toBe(
      false,
    );
  });
});

describe("sameForm", () => {
  it("ignores the order of the fields and a browser's line endings", () => {
    const sent = new FormData();
    for (const [name, value] of [...planForm(plan)].reverse()) {
      sent.append(name, String(value).replace(/\n/g, "\r\n"));
    }
    expect(sameForm(sent, planForm(plan))).toBe(true);
  });

  it("sees a change", () => {
    const sent = planForm(plan);
    sent.set("start_time", "19:30");
    expect(sameForm(sent, planForm(plan))).toBe(false);
  });
});
