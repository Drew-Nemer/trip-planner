import { describe, expect, it } from "vitest";
import { askAlso, askLess } from "./asking";

const of = (...ids: string[]) => ids.map((id) => ({ id }));

describe("one question for several things without a bag", () => {
  it("asks about everything that was tapped, in that order", () => {
    const all = ["socks", "tee", "bra", "robe"].reduce(
      (now, id) => askAlso(now, of(id)),
      of(),
    );
    expect(all).toEqual(of("socks", "tee", "bra", "robe"));
  });

  it("lets go of a thing that is tapped again", () => {
    expect(askAlso(of("socks", "tee"), of("socks"))).toEqual(of("tee"));
    expect(askAlso(of("socks"), of("socks"))).toEqual([]);
  });

  it("adds only what is new of several at once", () => {
    expect(askAlso(of("socks"), of("socks", "tee"))).toEqual(
      of("socks", "tee"),
    );
  });

  it("goes on about the others when one was packed meanwhile", () => {
    expect(askLess(of("socks", "tee"), of("tee", "wallet"))).toEqual(
      of("socks"),
    );
  });
});
