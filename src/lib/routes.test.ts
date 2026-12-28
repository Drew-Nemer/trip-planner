import { describe, expect, it } from "vitest";
import { spaceKeyIn } from "./routes";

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
