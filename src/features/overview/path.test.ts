import { describe, expect, it } from "vitest";
import { roadPath, STOP_WIDTH, stopPoint, stopTones } from "./path";

const plan = (
  id: string,
  start_time: string | null,
  status: "planned" | "idea" | "done" = "planned",
  end_time: string | null = null,
) => ({ id, start_time, end_time, status });

describe("the road through a day", () => {
  it("puts each stop in the middle of its stretch, rising and dipping in turn", () => {
    expect(stopPoint(0).x).toBe(STOP_WIDTH / 2);
    expect(stopPoint(1).x).toBe(STOP_WIDTH * 1.5);
    expect(stopPoint(0).y).not.toBe(stopPoint(1).y);
    expect(stopPoint(0).y).toBe(stopPoint(2).y);
  });

  it("passes through every stop and runs off both edges", () => {
    const path = roadPath(3);
    for (const index of [0, 1, 2]) {
      const { x, y } = stopPoint(index);
      expect(path).toContain(` ${x} ${y}`);
    }
    expect(path.startsWith(`M${-STOP_WIDTH / 2} `)).toBe(true);
    expect(path).toContain(` ${STOP_WIDTH * 3.5} `);
  });

  it("still draws a road for a day with one stop", () => {
    expect(roadPath(1)).toContain(` ${stopPoint(0).x} ${stopPoint(0).y}`);
  });
});

describe("how the stops of a day stand", () => {
  const day = [
    plan("breakfast", "08:00", "planned", "09:00"),
    plan("ski", "09:30", "planned", "12:00"),
    plan("lunch", "13:00", "idea"),
    plan("dinner", "19:30"),
    plan("spa", "21:00"),
  ];

  it("follows the clock on the day itself", () => {
    const tones = stopTones(day, 10 * 60);
    expect(tones.get("breakfast")).toBe("past");
    expect(tones.get("ski")).toBe("now");
    expect(tones.get("lunch")).toBe("maybe");
    expect(tones.get("dinner")).toBe("next");
    expect(tones.get("spa")).toBe("later");
  });

  it("leaves a day ahead untouched by the clock", () => {
    const tones = stopTones(day, null);
    expect([...tones.values()]).toEqual([
      "later",
      "later",
      "maybe",
      "later",
      "later",
    ]);
  });

  it("quiets a day that has passed, and keeps a maybe a maybe", () => {
    const tones = stopTones(day, "over");
    expect(tones.get("ski")).toBe("past");
    expect(tones.get("lunch")).toBe("maybe");
  });
});
