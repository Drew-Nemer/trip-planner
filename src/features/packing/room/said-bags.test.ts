import { describe, expect, it } from "vitest";
import { fileItem } from "../words";
import { keepSaid, type SaidBags, saidBagFor } from "./said-bags";

const duffel = { id: "duffel", kind: "duffel" };
const purse = { id: "purse", kind: "handbag" };
const carryOn = { id: "carry-on", kind: "carry_on" };
const thing = (name: string) => ({ name, category: fileItem(name).category });

/** Where each goes after these answers, or "ask". */
function after(
  answers: [string, { id: string }][],
  names: string[],
  bags = [duffel, purse],
) {
  const said: SaidBags = new Map();
  for (const [name, bag] of answers) keepSaid(said, thing(name), bag.id);
  return names.map((name) => saidBagFor(said, thing(name), bags) ?? "ask");
}

describe("what an answer to 'Which bag?' holds for", () => {
  it("makeup in the purse takes only makeup with it", () => {
    expect(
      after(
        [["Mascara", purse]],
        ["Lipstick", "Ski goggles", "Sleep mask", "Phone tripod", "Red dress"],
      ),
    ).toEqual(["purse", "ask", "ask", "ask", "ask"]);
    expect(after([["Mascara", purse]], ["Hair dryer", "Water bottle"])).toEqual(
      ["ask", "ask"],
    );
  });

  it("clothes in the suitcase take all that is packed away with them", () => {
    expect(
      after(
        [["Red dress", duffel]],
        ["Boots", "Ski goggles", "Water bottle", "Phone tripod", "Mascara"],
      ),
    ).toEqual(["duffel", "duffel", "duffel", "duffel", "duffel"]);
  });

  it("leaves what is kept at hand out of that", () => {
    const small = ["Passport", "Phone charger", "Ibuprofen"];
    expect(after([["Red dress", duffel]], small)).toEqual([
      "ask",
      "ask",
      "ask",
    ]);
    expect(after([["Passport", purse]], small)).toEqual([
      "purse",
      "purse",
      "purse",
    ]);
    // An iPad in the suitcase does not send the passport there.
    expect(after([["iPad", duffel]], small)).toEqual(["ask", "duffel", "ask"]);
  });

  it("her own answer for a heading beats the one for the rest", () => {
    const answers: [string, { id: string }][] = [
      ["Mascara", purse],
      ["Red dress", duffel],
    ];
    expect(after(answers, ["Lipstick", "Ski goggles"])).toEqual([
      "purse",
      "duffel",
    ]);
  });

  it("a carry-on is the big one only where there is no bigger", () => {
    const answers: [string, { id: string }][] = [["Mascara", carryOn]];
    expect(after(answers, ["Ski goggles"], [duffel, carryOn])).toEqual(["ask"]);
    expect(after(answers, ["Ski goggles"], [carryOn, purse])).toEqual([
      "carry-on",
    ]);
  });

  it("asks about a computer each time", () => {
    expect(after([["Laptop", duffel]], ["Laptop", "iPad"])).toEqual([
      "ask",
      "ask",
    ]);
  });
});
