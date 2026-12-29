import { describe, expect, it } from "vitest";
import { pageIn, routes, spaceKeyIn } from "./routes";

const KEY = "Zk3v9Qm2-xT7_pLr8Wc1Ns4Yb6Hd0Jf5";

describe("spaceKeyIn", () => {
  it("finds the key in a pasted link, with or without a page after it", () => {
    expect(spaceKeyIn(`https://example.com/s/${KEY}`)).toBe(KEY);
    expect(spaceKeyIn(` https://example.com/s/${KEY}/t/abc/packing \n`)).toBe(
      KEY,
    );
    expect(spaceKeyIn(KEY)).toBe(KEY);
  });

  it("refuses anything that is not a link to a space", () => {
    expect(spaceKeyIn("https://example.com/")).toBeNull();
    expect(spaceKeyIn("https://example.com/s/short")).toBeNull();
    expect(spaceKeyIn("my trip link")).toBeNull();
  });
});

describe("pageIn", () => {
  const TRIP = "0b9f2c1e-5d7a-4c3b-9e8f-1a2b3c4d5e6f";
  const MAYA = "1c9f2c1e-5d7a-4c3b-9e8f-1a2b3c4d5e6f";
  const ALEX = "2d9f2c1e-5d7a-4c3b-9e8f-1a2b3c4d5e6f";

  it("keeps an invite to a trip as it is", () => {
    const invite = routes.join(KEY, TRIP);
    expect(pageIn(`Tap this: https://example.com${invite}`)).toBe(invite);
  });

  it("keeps an invite outside the trip, whose bars it must not show", () => {
    expect(routes.join(KEY, TRIP).startsWith(routes.trip(KEY, TRIP))).toBe(
      false,
    );
  });

  it("keeps who sent an invite, and who it is for", () => {
    const invite = routes.join(KEY, TRIP, { by: MAYA, to: ALEX });
    expect(pageIn(`Tap this: https://example.com${invite} See you!`)).toBe(
      invite,
    );
    expect(pageIn(`https://example.com${routes.join(KEY, TRIP)}?by=me`)).toBe(
      routes.join(KEY, TRIP),
    );
  });

  it("opens the trips for any other link, or the key alone", () => {
    expect(pageIn(`https://example.com/s/${KEY}/profile`)).toBe(
      routes.space(KEY),
    );
    expect(pageIn(`https://example.com/s/${KEY}/t/${TRIP}/packing`)).toBe(
      routes.space(KEY),
    );
    expect(pageIn(KEY)).toBe(routes.space(KEY));
  });

  it("refuses what is not a link to a household", () => {
    expect(pageIn("https://example.com/s/short")).toBeNull();
  });
});
