import { describe, expect, it } from "vitest";
import type { PackingItem } from "@/lib/database.types";
import { type Choices, keepBoth, removeChoice, swapIn } from "./choices";
import { renamedPiece, slotFor } from "./garments";
import { lastStep, lastSwap, remember, type Step, undoLabel } from "./history";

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

/** A look with one choice. */
const wearing = (...ids: string[]): Choices => ({
  count: 1,
  chosen: null,
  pieces: ids.map((id) => ({ packing_item_id: id, choices: null })),
});
/** What one choice, A unless said, wore before something changed. */
const wore = (ids: string[], choice = 1): Step => ({ worn: ids, choice });

/** Undoes everything there is to undo, and says what each step did. */
function undoAll(steps: Step[], worn: string[]) {
  const labels: string[] = [];
  let now = worn;
  let left = steps;
  for (;;) {
    const last = lastStep(left, closet, wearing(...now));
    if (!last || !("off" in last.reversal)) break;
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
      wore(["top"]), // then the coat went on
      wore(["top", "coat"]), // then the top was swapped
      wore(["other", "coat"]), // then the coat came off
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
    const steps = [wore(["coat"]), wore(["top"])];
    expect(lastStep(steps, closet, wearing("top"))?.reversal).toEqual({
      off: [top],
      on: [coat],
      choice: 1,
    });
    expect(lastStep([wore(["top"])], closet, wearing("top"))).toBeNull();
  });

  it("leaves out a piece that has been deleted since", () => {
    expect(lastStep([wore(["gone"])], closet, wearing())).toBeNull();
  });

  it("brings the look and the name back together, as one step", () => {
    const once = remember([], { piece: top });
    const steps = remember(once, { piece: { ...top, name: "Red turtleneck" } });
    expect(steps).toHaveLength(1);
    const changed = piece("top", "Burgundy cable knit turtleneck", {
      neck: "crew",
    });
    const last = lastStep(steps, [changed, coat], wearing("top"));
    expect(last?.reversal).toEqual({ piece: top });
    expect(last && undoLabel(last.reversal)).toBe(
      "Undo, back to Black turtleneck",
    );
    expect(lastStep(steps, closet, wearing("top"))).toBeNull();
  });
});

describe("undo with choices", () => {
  const one = wearing("top", "coat");
  const two = keepBoth(one, 1, ["other"], ["top"]);

  it("goes back in the choice where it happened", () => {
    const now = swapIn(two, 2, ["coat"], []);
    expect(lastStep([wore(["top", "coat"], 2)], closet, now)?.reversal).toEqual(
      { off: [], on: [coat], choice: 2 },
    );
  });

  it("goes back to before “Keep both”, and brings a choice back", () => {
    const kept = lastStep([{ look: one, shown: 1 }], closet, two);
    expect(kept?.reversal).toMatchObject({ look: one, shown: 1 });
    expect(kept && undoLabel(kept.reversal)).toBe(
      "Undo, back to before “Keep both”",
    );
    const removed = lastStep(
      [{ look: two, shown: 2 }],
      closet,
      removeChoice(two, 2),
    );
    expect(removed && undoLabel(removed.reversal)).toBe(
      "Undo, the choice comes back",
    );
  });

  it("passes over choices that are as they were", () => {
    expect(lastStep([{ look: two, shown: 1 }], closet, two)).toBeNull();
  });
});

describe("keeping both after a swap", () => {
  const cardigan = piece("cardigan", "Grey cardigan");
  const blazer = piece("blazer", "Black blazer");
  const dress = piece("dress", "Black slip dress");
  const skirt = piece("skirt", "Plaid skirt");
  const all = [...closet, cardigan, blazer, dress, skirt];
  const swap = (steps: Step[], now: Choices, shown = 1) =>
    lastSwap(steps, all, now, shown);

  it("is offered after a swap, not after putting on or taking off", () => {
    expect(swap([wore(["top", "coat"])], wearing("top", "blazer"))).toEqual({
      off: ["coat"],
      on: ["blazer"],
    });
    expect(swap([wore(["top"])], wearing("top", "coat"))).toBeNull();
    expect(swap([wore(["top", "coat"])], wearing("top"))).toBeNull();
    expect(swap([], wearing("top"))).toBeNull();
  });

  it("goes back past the coats she only tried on", () => {
    const steps = [wore(["top", "coat"]), wore(["top", "blazer"])];
    expect(swap(steps, wearing("top", "cardigan"))).toEqual({
      off: ["coat"],
      on: ["cardigan"],
    });
  });

  it("takes a dress for a top and a skirt as one swap", () => {
    const steps = [wore(["dress"]), wore([]), wore(["top"])];
    expect(swap(steps, wearing("top", "skirt"))).toEqual({
      off: ["dress"],
      on: ["top", "skirt"],
    });
  });

  it("leaves an earlier change to another part alone", () => {
    const steps = [wore(["other", "coat"]), wore(["top", "coat"])];
    expect(swap(steps, wearing("top", "cardigan"))).toEqual({
      off: ["coat"],
      on: ["cardigan"],
    });
  });

  it("is not offered for a look that is a choice already", () => {
    const two = keepBoth(wearing("top", "cardigan"), 1, ["coat"], ["cardigan"]);
    // On B she goes back to the coat, which is A.
    const now = swapIn(two, 2, ["cardigan"], ["coat"]);
    expect(swap([wore(["top", "cardigan"], 2)], now, 2)).toBeNull();
    // A swap in one choice says nothing about another.
    expect(swap([wore(["top", "cardigan"], 2)], two, 1)).toBeNull();
  });

  it("stops at three", () => {
    const two = keepBoth(wearing("top", "cardigan"), 1, ["coat"], ["cardigan"]);
    const blazerOn = swapIn(two, 2, ["cardigan"], ["blazer"]);
    const steps = [wore(["top", "cardigan"], 2)];
    expect(swap(steps, blazerOn, 2)).toEqual({
      off: ["cardigan"],
      on: ["blazer"],
    });
    const three = keepBoth(blazerOn, 2, ["cardigan"], ["blazer"]);
    const other = swapIn(three, 3, ["top"], ["other"]);
    expect(swap([wore(["top", "blazer"], 3)], other, 3)).toBeNull();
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

  it("needs its part written down only while its name leaves it open", () => {
    const coat = { ...top, name: "White coat", slot: null, look: null };
    const own = renamedPiece(coat, "The fluffy one");
    expect(own.slot).toBe("layer");
    const look = { is: "White coat" };
    expect(renamedPiece({ ...own, look }, "White coat")).toEqual({
      ...coat,
      look,
    });
  });
});

describe("undo for the lock", () => {
  const open = { closed: false, byHand: false, opened: false };
  const closed = { closed: true, byHand: false, opened: false };

  it("puts the lock back as it was, before anything older", () => {
    const steps = remember([{ worn: [], choice: 1 }], { lock: closed });
    const last = lastStep(steps, closet, wearing());
    expect(last?.reversal).toEqual({ lock: closed });
    expect(last?.rest).toHaveLength(1);
    expect(last && undoLabel(last.reversal)).toBe(
      "Undo, the lock closes again",
    );
    expect(undoLabel({ lock: open })).toBe("Undo, the lock opens again");
  });

  it("has nothing to undo once it is closed and opened again", () => {
    const steps = remember(remember([], { lock: open }), { lock: closed });
    expect(steps).toEqual([]);
  });
});

describe("undo of packing", () => {
  const out = { bag_id: null, bag: null, pocket: null, packed: false };
  const inIt = { bag_id: "teal", bag: "Suitcase", pocket: null, packed: true };
  const put = (each: PackingItem, where: typeof out | typeof inIt) => ({
    ...each,
    ...where,
  });

  it("takes out what was put in, and puts back what was taken out", () => {
    const before = [{ id: "top", ...out }];
    const last = lastStep(
      [{ bagged: before }],
      [put(top, inIt)],
      wearing("top"),
    );
    expect(last?.reversal).toMatchObject({ bagged: before });
    expect(last && undoLabel(last.reversal)).toBe(
      "Undo, Black turtleneck out of the bag",
    );
    const again = lastStep(
      [{ bagged: [{ id: "top", ...inIt }] }],
      [put(top, out)],
      wearing("top"),
    );
    expect(again && undoLabel(again.reversal)).toBe(
      "Undo, Black turtleneck back in the bag",
    );
  });

  it("is one step for a whole look, and only for what moved", () => {
    const all = closet.map((each) => put(each, inIt));
    const steps: Step[] = [
      { bagged: closet.map(({ id }) => ({ id, ...out })) },
    ];
    const last = lastStep(steps, all, wearing("top", "coat"));
    expect(last?.rest).toEqual([]);
    expect(last && undoLabel(last.reversal)).toBe(
      "Undo, 3 pieces out of the bag",
    );
    const one = lastStep(
      steps,
      [put(top, out), put(other, out), put(coat, inIt)],
      wearing("top"),
    );
    expect(one?.reversal).toMatchObject({ bagged: [{ id: "coat" }] });
  });

  it("names the bag when a packed piece only changed bags", () => {
    const last = lastStep(
      [{ bagged: [{ id: "top", ...inIt }] }],
      [{ ...put(top, inIt), bag_id: "tote", bag: "Tote" }],
      wearing("top"),
    );
    expect(last && undoLabel(last.reversal)).toBe(
      "Undo, Black turtleneck back to Suitcase",
    );
  });

  it("doesn't stand in the way of keeping both", () => {
    const steps: Step[] = [
      wore(["top"]),
      { bagged: [{ id: "other", ...out }] },
    ];
    expect(lastSwap(steps, closet, wearing("other"), 1)).toEqual({
      off: ["top"],
      on: ["other"],
    });
  });
});

describe("undo of something typed", () => {
  it("says which new pieces go off the packing list too", () => {
    const steps: Step[] = [{ worn: ["top"], choice: 1, made: ["coat"] }];
    const last = lastStep(steps, closet, wearing("top", "coat"));
    expect(last?.reversal).toMatchObject({ off: [coat], made: ["coat"] });
    expect(last && undoLabel(last.reversal)).toBe("Undo, Camel coat off");
  });
});

describe("one sentence with several changes", () => {
  const was: Step = {
    all: [{ piece: piece("coat", "Red coat") }, wore(["top", "coat"])],
  };

  it("is one step, and says all it takes back", () => {
    const last = lastStep([wore([]), was], closet, wearing("top"));
    expect(last?.rest).toHaveLength(1);
    expect(last && undoLabel(last.reversal)).toBe(
      "Undo, back to Red coat, Camel coat back on",
    );
  });

  it("leaves out what is as it was already", () => {
    const last = lastStep([was], closet, wearing("top", "coat"));
    expect(last?.reversal).toMatchObject({ piece: { name: "Red coat" } });
  });
});
