import { describe, expect, it } from "vitest";
import { plan } from "@/features/itinerary/test-plans";
import { detailOf, placeName } from "./detail";

describe("the place under a plan's name", () => {
  it("is the name of the place, without its street", () => {
    expect(placeName("Doc Ponds, 294 Mountain Rd, Stowe, VT")).toBe(
      "Doc Ponds",
    );
    expect(placeName("Main Street, Stowe, VT")).toBe("Main Street");
    expect(placeName("Pier 56")).toBe("Pier 56");
    expect(placeName("9th Avenue Diner, New York")).toBe("9th Avenue Diner");
  });

  it("is nothing when there is only a street", () => {
    expect(placeName("85 Pike St, Seattle, WA")).toBeNull();
    expect(placeName("1200 Ocean Avenue")).toBeNull();
    expect(placeName("44B West 10th Street, New York")).toBeNull();
    expect(placeName("4000 Mountain Road Unit 6, Stowe")).toBeNull();
    expect(placeName("612 Route 100 N, Ludlow")).toBeNull();
  });
});

describe("the line under a plan's name", () => {
  it("keeps the place and the time apart, so only the place is cut", () => {
    expect(
      detailOf(
        plan({
          title: "Dinner",
          category: "food",
          location: "Pier 56, Seattle",
          start_time: "18:45",
          end_time: "20:30",
        }),
      ),
    ).toEqual({ where: "Pier 56", when: "until 8:30" });
  });

  it("says only the time when the name says the place already", () => {
    expect(
      detailOf(
        plan({
          title: "Dinner at Doc Ponds",
          category: "food",
          location: "Doc Ponds, Stowe, VT",
          start_time: "20:00",
          end_time: "21:30",
        }),
      ),
    ).toEqual({ where: null, when: "Until 9:30" });
  });

  it("says where a train leaves from and when it arrives", () => {
    expect(
      detailOf(
        plan({
          title: "Train to Portland",
          category: "travel",
          travel_mode: "train",
          location: "North Station, Boston",
          start_time: "09:00",
          end_time: "11:25",
        }),
      ),
    ).toEqual({ where: "From North Station", when: "arrives 11:25" });
  });

  it("says AM for an end that is earlier on the clock than the start", () => {
    const skiing = { title: "Skiing", location: null, start_time: "13:00" };
    expect(detailOf(plan({ ...skiing, end_time: "05:00" })).when).toBe(
      "Until 5 AM",
    );
    expect(detailOf(plan({ ...skiing, end_time: "17:00" })).when).toBe(
      "Until 5:00",
    );
  });
});
