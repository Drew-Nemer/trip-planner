import { describe, expect, it } from "vitest";
import {
  FRI,
  lodge,
  MON,
  plan,
  SAT,
  TRIP,
} from "@/features/itinerary/test-plans";
import { dayWordIn, noBedWords, stayWords, wayWords } from "./words";

const on = dayWordIn(TRIP);
/** Long enough for two Fridays. */
const onLong = dayWordIn({ start_date: FRI, end_date: "2027-03-18" });

describe("the words on a line", () => {
  it("names days by their weekday, and by their date where that comes twice", () => {
    expect(on(FRI)).toBe("Fri");
    expect(on("2027-03-04")).toBe("Mar 4");
    expect(onLong(FRI)).toBe("Mar 5");
  });

  it("tells when the way there leaves and arrives", () => {
    const bus = plan({
      title: "Bus to Lakeview",
      category: "travel",
      day: FRI,
      start_time: "09:00",
      end_time: "13:10",
      status: "booked",
    });
    expect(wayWords(bus, on)).toBe("Fri 9 AM to 1:10 PM, booked");
    expect(wayWords(bus, onLong)).toBe("Mar 5, 9 AM to 1:10 PM, booked");
    expect(wayWords({ ...bus, end_time: null, status: "idea" }, on)).toBe(
      "Maybe, Fri 9 AM",
    );
    const loose = { ...bus, start_time: null, end_time: null };
    expect(wayWords({ ...loose, place_at: 15 * 60 }, on)).toBe(
      "Fri afternoon, booked",
    );
    expect(wayWords({ ...loose, status: "planned" }, on)).toBe("Fri");
  });

  it("tells the days of a stay", () => {
    expect(stayWords(lodge(), on)).toBe("Fri to Mon, booked");
    expect(stayWords(lodge(), onLong)).toBe("Mar 5 to 8, booked");
    const open = { confirmation: null, end_day: null };
    expect(stayWords(lodge({ ...open, status: "planned" }), on)).toBe("Fri");
  });

  it("tells the nights without a bed", () => {
    expect(noBedWords(FRI, SAT, on)).toBe("No bed for Fri night");
    expect(noBedWords(FRI, MON, on)).toBe("No bed from Fri to Mon");
    expect(noBedWords(FRI, SAT, onLong)).toBe("No bed on Mar 5");
  });
});
