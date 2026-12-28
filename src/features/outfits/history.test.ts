import { describe, expect, it } from "vitest";
import type { PackingItem } from "@/lib/database.types";
import { renamedPiece, slotFor } from "./garments";
import { lastStep, remember, type Step, undoLabel } from "./history";

const piece = (id: string, name: string, look: PackingItem["look"] = null) =>
  ({
    id,
    name,
    look,
    category: "clothes",
    slot: null,
  }) as unknown as PackingItem;

const top = piece("top", "Black turtleneck");
const other = piece("other", "Cream sweater");
const coat = piece("coat", "Camel coat");
const closet = [top, other, coat];

/** Undoes everything there is to undo, and says what each step did. */
function undoAll(steps: Step[], worn: string[]) {
  const labels: string[] = [];
  let now = worn;
  let left = steps;
  for (;;) {
    const last = lastStep(left, closet, now);
    if (!last || "piece" in last.reversal) break;
    const { off, on } = last.reversal;
    labels.push(undoLabel(last.reversal));
    now = [
      ...now.filter((id) => !off.some((each) => each.id === id)),
      ...on.map((each) => each.id),
    ];
    left = last.rest;
  }
  return { labels, now };
}

describe("undo on the dressing screen", () => {
  it("goes back a step at a time: on, swapped, off", () => {
    const steps = [
      { worn: ["top"] }, // then the coat went on
      { worn: ["top", "coat"] }, // then the top was swapped
      { worn: ["other", "coat"] }, // then the coat came off
    ].reduce(remember, [] as Step[]);
    expect(undoAll(steps, ["other"])).toEqual({
      labels: [
        "Undo, Camel coat back on",
        "Undo, Black turtleneck back on, Cream sweater off",
        "Undo, Camel coat off",
      ],
      now: ["top"],
    });
  });

  it("passes over a step that no longer changes anything", () => {
    const steps = [{ worn: ["coat"] }, { worn: ["top"] }];
    expect(lastStep(steps, closet, ["top"])?.reversal).toEqual({
      off: [top],
      on: [coat],
    });
    expect(lastStep([{ worn: ["top"] }], closet, ["top"])).toBeNull();
  });

  it("leaves out a piece that has been deleted since", () => {
    expect(lastStep([{ worn: ["gone"] }], closet, [])).toBeNull();
  });

  it("brings the look and the name back together, as one step", () => {
    const once = remember([], { piece: top });
    const steps = remember(once, { piece: { ...top, name: "Red turtleneck" } });
    expect(steps).toHaveLength(1);
    const changed = piece("top", "Burgundy cable knit turtleneck", {
      neck: "crew",
    });
    const last = lastStep(steps, [changed, coat], ["top"]);
    expect(last?.reversal).toEqual({ piece: top });
    expect(last && undoLabel(last.reversal)).toBe(
      "Undo, back to Black turtleneck",
    );
    expect(lastStep(steps, closet, ["top"])).toBeNull();
  });
});

describe("a renamed piece", () => {
  it("stays on the same part of the body", () => {
    expect(renamedPiece(top, "Burgundy turtleneck")).toEqual({
      ...top,
      name: "Burgundy turtleneck",
    });
    const odd = renamedPiece(top, "Wool socks");
    expect(slotFor(odd)).toBe("top");
    expect(odd.slot).toBe("top");
  });
});
