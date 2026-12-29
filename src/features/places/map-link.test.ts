import { describe, expect, it } from "vitest";
import { isShort, mapLinkIn, readMapLink } from "./map-link";

const read = (link: string) => readMapLink(new URL(link));

describe("mapLinkIn", () => {
  it("finds the link in what the phone shares", () => {
    const shared = "Hen of the Wood\nhttps://maps.app.goo.gl/AbC123?g_st=ic";
    expect(mapLinkIn(shared)?.hostname).toBe("maps.app.goo.gl");
  });

  it("leaves other links and addresses alone", () => {
    expect(mapLinkIn("https://example.com/maps/place/Here")).toBeNull();
    expect(mapLinkIn("https://google.com.example.com/maps?q=x")).toBeNull();
    expect(mapLinkIn("https://www.google.com/search?q=dinner")).toBeNull();
    expect(mapLinkIn("https://goo.gl/other")).toBeNull();
    expect(mapLinkIn("55 Main St, Stowe")).toBeNull();
  });

  it("knows which links have to be followed", () => {
    expect(isShort(new URL("https://maps.app.goo.gl/AbC123"))).toBe(true);
    expect(isShort(new URL("https://goo.gl/maps/AbC123"))).toBe(true);
    expect(isShort(new URL("https://www.google.com/maps?q=x"))).toBe(false);
  });
});

describe("readMapLink", () => {
  it("reads a Google place with its pin", () => {
    expect(
      read(
        "https://www.google.com/maps/place/Hen+of+the+Wood/@44.33,-72.75,17z/data=!3m1!4b1!4m6!3m5!1s0x4c!8m2!3d44.3381!4d-72.7562!16s",
      ),
    ).toEqual({
      words: "Hen of the Wood",
      point: { lat: 44.3381, lon: -72.7562 },
    });
  });

  it("reads the address a short Google link leads to", () => {
    expect(
      read(
        "https://maps.google.com/maps?q=Hen+of+the+Wood,+14+S+Main+St,+Waterbury,+VT&ftid=0x4c",
      ),
    ).toEqual({
      words: "Hen of the Wood, 14 S Main St, Waterbury, VT",
      point: null,
    });
  });

  it("reads an Apple place, old and new", () => {
    expect(
      read(
        "https://maps.apple.com/?address=14%20S%20Main%20St,%20Waterbury,%20VT&ll=44.3381,-72.7562&q=Hen%20of%20the%20Wood",
      ),
    ).toEqual({
      words: "Hen of the Wood, 14 S Main St, Waterbury, VT",
      point: { lat: 44.3381, lon: -72.7562 },
    });
    expect(
      read(
        "https://maps.apple.com/place?address=14+S+Main+St,+Waterbury&coordinate=44.3381,-72.7562&name=Hen+of+the+Wood",
      )?.words,
    ).toBe("Hen of the Wood, 14 S Main St, Waterbury");
  });

  it("reads a dropped pin, which has no name", () => {
    expect(read("https://www.google.com/maps?q=44.5,-72.7")).toEqual({
      words: null,
      point: { lat: 44.5, lon: -72.7 },
    });
  });

  it("says nothing about a map without a place", () => {
    expect(read("https://www.google.com/maps")).toBeNull();
    expect(read("https://example.com/?q=here")).toBeNull();
  });
});
