import { describe, expect, it } from "vitest";
import {
  clockWays,
  cutWords,
  fitHalf,
  fitMoment,
  fitName,
  fitPlan,
  linesOf,
  partWays,
  wordWidth,
} from "./fitting";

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

  // A phone that is turned upright still has the sizes of a wide screen for a
  // moment, which leaves less than nothing beside a picture.
  it("comes to an end where there is no room at all", () => {
    for (const width of [0, -1 / 3, -40]) {
      const lines = linesOf("Lunch by the lake", { width, size: 12.5 });
      expect(lines).toBeGreaterThan(3);
      expect(lines).toBeLessThan(20);
    }
  });
});

describe("fitName", () => {
  it("writes a long word smaller, so that it stays whole", () => {
    const { size, isWhole } = fitName("Baseball game", {
      width: 50,
      height: 60,
      size: 12.5,
    });
    expect(isWhole).toBe(true);
    expect(size).toBeLessThan(12.5);
    expect(wordWidth("Baseball") * size).toBeLessThanOrEqual(50);
  });

  it("puts the letters closer when only that keeps a word whole", () => {
    const line = { width: 47, height: 60, size: 12.5 };
    expect(fitName("Sledding", line)).toMatchObject({
      size: 11,
      isTight: true,
      isCut: false,
      isWhole: true,
    });
    // Never only to say more words: those can end in dots.
    expect(fitName("Hot tea, then a walk in the snow", line).size).toBe(12.5);
  });

  it("goes on after a hyphen, as the browser does", () => {
    const line = { width: 70, height: 60, size: 12.5 };
    expect(fitName("Shuttle to Mont-Tremblant", line).isCut).toBe(false);
  });

  it("keeps an hour on one line with its half of the day", () => {
    const line = { width: 45.5, height: 60, size: 12.5 };
    expect(fitName("8:30\u00a0AM Tea", line).isTight).toBe(true);
    expect(fitName("8:30 AM Tea", line).size).toBe(12.5);
  });

  it("cuts a word that never fits, no smaller than can be read", () => {
    expect(
      fitName("Kunsthistorisches Museum", {
        width: 40,
        height: 90,
        size: 12.5,
      }),
    ).toMatchObject({ size: 11, width: 40, isCut: true });
  });
});

describe("cutWords", () => {
  it("ends a word that is too wide in dots and keeps the others", () => {
    const line = { width: 44.5, size: 11 };
    expect(cutWords("Shopping in town", line)).toBe("Shopp… in town");
    expect(cutWords("Houseboat on the lake", line)).toBe("House… on the lake");
    expect(cutWords("Ice skating", line)).toBe("Ice skating");
  });
});

describe("clockWays", () => {
  it("can do without the half of the day only where minutes say it is a time", () => {
    expect(clockWays(12 * 60 + 30)).toEqual(["12:30\u00a0PM", "12:30"]);
    expect(clockWays(14 * 60)).toEqual(["2\u00a0PM"]);
  });
});

describe("fitPlan", () => {
  const day = { width: 103, figures: 0, isShaded: false, sizes };
  const at = (hour: number, minute = 0) => clockWays(hour * 60 + minute);

  it("has the picture beside the name while it is low", () => {
    expect(fitPlan("Lunch by the lake", { ...day, height: 40 })).toMatchObject({
      mark: "beside",
      time: null,
      name: { size: 12.5, isWhole: true },
    });
  });

  it("leaves the picture out before the name", () => {
    expect(
      fitPlan("Museum of natural history", { ...day, height: 40 }),
    ).toMatchObject({ mark: null, name: { isWhole: true } });
  });

  it("writes the hour in front of the name while a plan is low", () => {
    expect(
      fitPlan("Slow brunch", { ...day, height: 41, clocks: at(10) }),
    ).toMatchObject({
      time: { words: "10\u00a0AM", isAbove: false },
      name: { isWhole: true },
    });
  });

  it("leaves the picture out before the hour", () => {
    expect(
      fitPlan("Mountain inn", { ...day, height: 32, clocks: at(15) }),
    ).toMatchObject({ mark: null, time: { words: "3\u00a0PM" } });
    expect(fitPlan("Mountain inn", { ...day, height: 32 })).toMatchObject({
      mark: "beside",
      time: null,
    });
  });

  it("says the hour above the name once the picture is above it", () => {
    expect(
      fitPlan("Lunch", { ...day, height: 80, clocks: at(12, 30) }),
    ).toMatchObject({
      mark: "above",
      time: { words: "12:30\u00a0PM", isAbove: true },
    });
  });

  it("leaves out AM or PM before a part of the name", () => {
    const low = { ...day, width: 75, height: 32, clocks: at(10, 30) };
    expect(fitPlan("Early morning", low)).toMatchObject({
      time: { words: "10:30" },
      name: { isWhole: true },
    });
  });

  it("says the hour of every plan that has one, however long its name", () => {
    const names = ["Spa", "Kunsthistorisches Museum with the children"];
    for (const name of names) {
      for (const height of [32, 41, 62, 84, 128]) {
        for (const figures of [0, 1, 2]) {
          const room = { ...day, height, figures, clocks: at(10, 15) };
          expect(fitPlan(name, room).time).not.toBeNull();
          const half = { ...room, width: 49 };
          expect(fitHalf(name, half).time).not.toBeNull();
        }
      }
    }
  });

  it("makes room for whoever stands there, until the words end above", () => {
    const dressed = { ...day, figures: 1 };
    expect(fitPlan("Lunch", { ...dressed, height: 80 }).room).toBe(28);
    expect(fitPlan("Lunch", { ...dressed, figures: 2, height: 80 }).room).toBe(
      43,
    );
    expect(fitPlan("Lunch", { ...dressed, height: 170 }).room).toBe(0);
  });

  it("says the part of the day where a plan has no hour, like an hour", () => {
    const clocks = partWays("Afternoon", "Spa");
    const low = { ...day, height: 41, clocks };
    expect(fitPlan("Spa", low)).toMatchObject({
      mark: "beside",
      time: { words: "Afternoon", isAbove: false },
      name: { isWhole: true },
    });
    expect(fitPlan("Spa", { ...low, height: 100 })).toMatchObject({
      mark: "above",
      time: { words: "Afternoon", isAbove: true },
    });
    // Also where that leaves less of a long name, beside whoever stands there.
    const long = "Kunsthistorisches Museum with the children";
    for (const figures of [0, 1, 2]) {
      expect(fitPlan(long, { ...low, figures }).time?.words).toBe("Afternoon");
    }
  });
});

describe("partWays", () => {
  it("is the word for it, unless the name says it already", () => {
    expect(partWays("Evening", "Bowling")).toEqual(["Evening"]);
    expect(partWays("Lunch", "Lunch in town")).toEqual([]);
    expect(partWays(null, "Bowling")).toEqual([]);
  });
});

describe("fitHalf", () => {
  const half = { width: 51, figures: 1, isShaded: false, sizes };

  it("says a part of the day only where the word is not too wide", () => {
    const room = { ...half, figures: 0 };
    const saysAt = (part: string, height: number, isMissing = false) => {
      const clocks = partWays(part, "Pictures");
      return fitHalf("Pictures", { ...room, height, isMissing, clocks });
    };
    for (const height of [32, 41, 84]) {
      expect(saysAt("Afternoon", height).time).toBeNull();
      // The outline of a missing look gives way to it.
      expect(saysAt("Morning", height, true)).toMatchObject({
        time: { words: "Morning" },
        hasFigure: false,
        room: 0,
      });
    }
  });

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

  it("leaves that outline out before it cuts a word", () => {
    expect(
      fitHalf("Skiing", { ...half, height: 32, isMissing: true }),
    ).toMatchObject({ hasFigure: false, room: 0, name: { isCut: false } });
  });

  it("says the hour above the name, or in front of it where it is low", () => {
    const alone = { ...half, figures: 0 };
    const clocks = clockWays(14 * 60);
    expect(
      fitHalf("Ski lesson", { ...alone, height: 84, clocks }),
    ).toMatchObject({
      mark: "above",
      time: { words: "2\u00a0PM", isAbove: true },
      name: { isWhole: true },
    });
    expect(
      fitHalf("Ski lesson", { ...alone, height: 32, clocks }),
    ).toMatchObject({ time: { isAbove: false }, name: { isWhole: true } });
  });

  it("leaves out AM or PM where a half is too narrow for it", () => {
    expect(
      fitHalf("Drive home", {
        ...half,
        height: 200,
        clocks: clockWays(12 * 60 + 30),
      }).time,
    ).toEqual({ words: "12:30", isAbove: true });
  });
});

describe("fitMoment", () => {
  const clocks = clockWays(17 * 60 + 45);

  it("says the hour where it fits on the line, and else leaves it out", () => {
    const at = (width: number) => fitMoment("Get ready", { width, clocks });
    expect(at(300)).toBe("5:45\u00a0PM");
    expect(at(90)).toBe("5:45");
    expect(at(70)).toBeNull();
  });
});
