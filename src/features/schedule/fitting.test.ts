import { describe, expect, it } from "vitest";
import { fitHalf, fitName, fitPlan, linesOf, wordWidth } from "./fitting";

const sizes = {
  mark: 29,
  beside: 31,
  name: 12.5,
  time: 15,
  room: 28,
  figure: 62,
  halfName: 12.5,
  halfRoom: 22,
  halfFigure: 54,
};

describe("linesOf", () => {
  it("starts a new line where a word does not fit", () => {
    expect(linesOf("Lunch", { width: 100, size: 12.5 })).toBe(1);
    expect(linesOf("Lunch by the lake", { width: 70, size: 12.5 })).toBe(2);
  });

  it("leaves room for the faces in front of the first word", () => {
    const line = { width: 92, size: 12.5 };
    expect(linesOf("Lunch out", line)).toBe(1);
    expect(linesOf("Lunch out", { ...line, lead: 40 })).toBe(2);
  });

  it("goes on on the next line with a word that fits on none", () => {
    expect(linesOf("Kunsthistorisches", { width: 50, size: 12.5 })).toBe(3);
  });
});

describe("fitName", () => {
  it("writes a long word smaller, so that it is not broken", () => {
    const { size, isWhole } = fitName("Baseball game", {
      width: 50,
      height: 60,
      size: 12.5,
    });
    expect(isWhole).toBe(true);
    expect(size).toBeLessThan(12.5);
    expect(wordWidth("Baseball") * size).toBeLessThanOrEqual(50);
  });

  it("breaks a word that never fits, no smaller than can be read", () => {
    expect(
      fitName("Kunsthistorisches Museum", {
        width: 40,
        height: 90,
        size: 12.5,
      }),
    ).toMatchObject({ size: 11, isBroken: true });
  });
});

describe("fitPlan", () => {
  const day = { width: 103, figures: 0, isShaded: false, sizes };

  it("has the picture beside the name while it is low", () => {
    expect(fitPlan("Lunch by the lake", { ...day, height: 40 })).toMatchObject({
      mark: "beside",
      isTimed: false,
      name: { size: 12.5, isWhole: true },
    });
  });

  it("leaves the picture out before the name", () => {
    expect(
      fitPlan("Museum of natural history", { ...day, height: 40 }),
    ).toMatchObject({ mark: null, name: { isWhole: true } });
  });

  it("has the picture above, and the time once there is room for it", () => {
    expect(fitPlan("Lunch", { ...day, height: 60 })).toMatchObject({
      mark: "above",
      isTimed: false,
    });
    expect(fitPlan("Lunch", { ...day, height: 80 }).isTimed).toBe(true);
  });

  it("makes room for whoever stands there, until the words end above", () => {
    const dressed = { ...day, figures: 1 };
    expect(fitPlan("Lunch", { ...dressed, height: 80 }).room).toBe(28);
    expect(fitPlan("Lunch", { ...dressed, figures: 2, height: 80 }).room).toBe(
      43,
    );
    expect(fitPlan("Lunch", { ...dressed, height: 170 }).room).toBe(0);
  });

  it("says the part of the day where a plan has no hour", () => {
    const low = { ...day, height: 41, part: "Afternoon" };
    expect(fitPlan("Spa", low)).toMatchObject({
      mark: "beside",
      isTimed: true,
    });
    // Next to her there is no room for its picture as well.
    expect(fitPlan("Spa", { ...low, figures: 1 })).toMatchObject({
      mark: null,
      isTimed: true,
      hasFigure: true,
    });
    expect(fitPlan("Spa", { ...low, part: null }).isTimed).toBe(false);
  });

  it("leaves that word out before it cuts a name", () => {
    const name = "Kunsthistorisches Museum with the children";
    const low = { ...day, height: 41 };
    expect(fitPlan(name, { ...low, part: "Afternoon" })).toEqual(
      fitPlan(name, low),
    );
  });
});

describe("fitHalf", () => {
  const half = { width: 49, figures: 1, isShaded: false, sizes };

  it("writes the name whole before anyone stands there", () => {
    expect(fitHalf("Bagels, breakfast", { ...half, height: 40 })).toMatchObject(
      { hasFigure: false, mark: null, room: 0 },
    );
    expect(fitHalf("Vintage shops", { ...half, height: 120 })).toMatchObject({
      hasFigure: true,
      name: { isWhole: true },
    });
  });

  it("shows the picture where there is no room for a figure", () => {
    expect(fitHalf("Kayaks", { ...half, height: 62 })).toMatchObject({
      hasFigure: false,
      mark: "above",
    });
  });

  it("always has the outline of a look that is missing", () => {
    expect(
      fitHalf("Hair", { ...half, height: 32, isMissing: true }),
    ).toMatchObject({ hasFigure: true, room: 22 });
  });

  it("leaves that outline out before it breaks a word", () => {
    expect(
      fitHalf("Skiing", { ...half, height: 32, isMissing: true }),
    ).toMatchObject({ hasFigure: false, room: 0, name: { isBroken: false } });
  });
});
