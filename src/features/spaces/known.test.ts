import { describe, expect, it } from "vitest";
import { forget, type Known, ownOf, readKnown, remember } from "./known";

const ann: Known = { key: "ann", name: "Ann’s trips", invited: false };
const ben: Known = { key: "ben", name: "Ben’s trips", invited: true };

describe("the households a device has opened", () => {
  it("keeps the first one when a second is started", () => {
    const second = { key: "new", name: "My trips", invited: false };
    expect(remember([ann], second)).toEqual([second, ann]);
  });

  it("puts their own before one they were invited to", () => {
    expect(remember([ann], ben)).toEqual([ann, ben]);
    expect(remember([ben], ann)).toEqual([ann, ben]);
  });

  it("knows a household once, by its newest name", () => {
    const renamed = { ...ann, name: "Ann & Ben’s trips" };
    expect(remember([ann, ben], renamed)).toEqual([renamed, ben]);
  });

  it("does not take an invited one for their own when its list is opened", () => {
    expect(remember([ben], { ...ben, invited: undefined })).toEqual([ben]);
  });

  it("does not take their own for an invited one when they try the link", () => {
    expect(remember([ann], { ...ann, invited: true })).toEqual([ann]);
  });

  it("takes a private link that was opened as theirs", () => {
    const opened = { key: "link", name: "Our trips", invited: undefined };
    expect(remember([], opened)).toEqual([{ ...opened, invited: false }]);
  });

  it("puts an opened copy behind the trips it was made of", () => {
    const copy = {
      key: "copy",
      name: "Ann’s trips (copy from Dec 28)",
      invited: false,
    };
    expect(remember([ann, ben], copy)).toEqual([ann, copy, ben]);
    expect(ownOf(remember([ann, ben], copy))).toEqual(ann);
    expect(ownOf(remember([ben], copy))).toEqual(copy);
  });

  it("lets go of one whose link stopped working", () => {
    expect(forget([ann, ben], "ann")).toEqual([ben]);
  });

  it("starts a new trip in their own, never in a friend's", () => {
    expect(ownOf([ann, ben])).toEqual(ann);
    expect(ownOf([ben])).toBeUndefined();
  });
});

describe("reading them back", () => {
  it("reads what was kept", () => {
    expect(readKnown(JSON.stringify([ann, ben]), "ben")).toEqual([ann, ben]);
  });

  it("still knows the one an older version kept", () => {
    const old = { key: "old", name: "", invited: false };
    expect(readKnown(null, "old")).toEqual([old]);
    expect(readKnown(JSON.stringify([ben]), "old")).toEqual([old, ben]);
  });

  it("shrugs at anything else", () => {
    expect(readKnown("{", null)).toEqual([]);
    expect(readKnown('[{"key":3},null,"x"]', null)).toEqual([]);
  });
});
