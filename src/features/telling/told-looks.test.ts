import { describe, expect, it } from "vitest";
import { readTold } from "./by-rules";
import { deedsFor } from "./deeds";
import type { Facts } from "./facts";
import { dressed, facts, look, PLANS, THINGS, thing } from "./test-trip";
import { answerFor, savedWords, wordsFor } from "./words";
import { workOut } from "./work-out";
import { asDressed } from "./worn-words";

const hear = (text: string, more: Partial<Facts> = {}) => {
  const all = facts({ ...dressed(), ...more });
  return workOut(readTold(text, all.around), all);
};

/** Each row as she reads it, with what it asks. */
function rows(text: string, more: Partial<Facts> = {}) {
  const { people } = facts();
  const { heard, rest } = hear(text, more);
  return [
    ...heard.flatMap(({ may }) => {
      const { title, was, detail, note } = wordsFor(may[0], people);
      return [
        [title, was && `not ${was}`, detail, note].filter(Boolean).join(" | "),
        ...(may.length > 1
          ? [`  ${may.map((one) => answerFor(one, may)).join(" / ")}?`]
          : []),
      ];
    }),
    ...rest.map(({ said, why }) => `? ${why ?? said}`),
  ];
}

/** What is saved with the first answer to every question. */
const saving = (text: string, more: Partial<Facts> = {}) =>
  deedsFor(
    hear(text, more).heard.map(({ may: [first] }) => first),
    "out",
  ).deeds;

describe("putting a look together", () => {
  it("starts one for a plan that has none", () => {
    const text = "Outfit for dinner Saturday: red dress, black boots, a clutch";
    expect(rows(text)).toMatchInlineSnapshot(`
      [
        "Red dress, Black boots, and Clutch | Ann’s new outfit for Dinner, Sat, Mar 6 | New on the packing list: Clutch",
      ]
    `);
    expect(saving(text)).toMatchInlineSnapshot(`
      [
        {
          "do": "wear",
          "look": null,
          "made": [
            "Clutch",
          ],
          "off": [],
          "on": [
            "red-dress",
            "black-boots",
          ],
          "to": "plan-4",
          "who": "ann",
        },
      ]
    `);
  });

  it("asks which one of several is meant", () => {
    const text = "I'm wearing one of my dresses to dinner Saturday";
    expect(rows(text)).toEqual([
      "Red dress | Ann’s new outfit for Dinner, Sat, Mar 6",
      "  Red dress / Black dress / New: Dress?",
    ]);
  });

  it.each([
    "Getting dressed for dinner Saturday, red dress, tights and a clutch",
    "Okay getting dressed for dinner Saturday the red dress and tights and a clutch",
    "Getting ready for dinner Saturday, red dress, tights and a clutch",
  ])("hears what is worn after getting dressed: %s", (text) => {
    const [first, ...others] = rows(text);
    expect(first).toMatch(
      /^Red dress, Tights, and Clutch \| Ann’s new outfit for Dinner, Sat, Mar 6/,
    );
    expect(others).toEqual([]);
  });

  it("leaves getting dressed alone where it is a plan", () => {
    for (const text of [
      "Getting dressed for dinner Saturday",
      "Getting dressed for dinner at 5, red dress",
      "Getting dressed for the show, tickets and cash",
    ]) {
      expect(asDressed(text)).toBe(text);
    }
    const text = "Get ready for dinner in the red dress";
    expect(asDressed(text)).toBe(text);
  });

  it("says which pair each answer means, for an outfit she has", () => {
    const text = "For dinner Friday the green dress and the boots";
    expect(rows(text)[1]).toBe(
      "  Change the outfit you have, with Black boots / Change the outfit you have, with Snow boots / Change the outfit you have, with new Boots / Make another outfit?",
    );
  });

  it("dresses for a meal that is no plan that day", () => {
    expect(rows("Wearing the red dress to brunch Sunday")).toEqual([
      "Red dress | Ann’s new outfit for Sun, Mar 7",
    ]);
  });

  it("puts one of several in the place of what is worn", () => {
    const text = "For dinner Friday swap the red dress for one of the suits";
    const suits = ["Gray suit", "Green suit"].map((name) => thing(name));
    const { things = [] } = dressed();
    const [asked, choices] = rows(text, { things: [...things, ...suits] });
    expect(asked).toContain("Gray suit");
    expect(asked).toContain("not Red dress");
    expect(choices).toContain("Green suit");
  });

  it("starts one for a plan told in the same breath", () => {
    const text =
      "Dinner at Joe Beef Sunday at 7, I'm wearing the red dress. With gold heels";
    expect(rows(text)).toMatchInlineSnapshot(`
      [
        "Dinner at Joe Beef | Sun, Mar 7, 7 PM",
        "Red dress and Gold heels | Ann’s new outfit for Dinner at Joe Beef, Sun, Mar 7",
      ]
    `);
    expect(saving(text).at(-1)).toMatchInlineSnapshot(`
      {
        "do": "wear",
        "look": null,
        "made": [],
        "off": [],
        "on": [
          "red-dress",
          "gold-heels",
        ],
        "to": {
          "deed": 0,
        },
        "who": "ann",
      }
    `);
  });

  it("keeps to the day when that plan is left out", () => {
    const { heard } = hear("Dinner at Joe Beef Sunday at 7 in the red dress");
    const [, { may }] = heard;
    expect(deedsFor(may, "out").deeds).toMatchObject([
      { do: "wear", to: { day: "2027-03-07", place: 19 * 60 } },
    ]);
  });

  it("asks whether it is the look there is, or another", () => {
    expect(
      rows("I'm wearing the black dress and gold heels to dinner Friday"),
    ).toMatchInlineSnapshot(`
      [
        "Black dress and Gold heels | not Red dress and Black boots | On Ann’s outfit for Dinner at Doc Ponds, Fri, Mar 5",
        "  Change the outfit you have / Make another outfit?",
      ]
    `);
  });

  it("asks which dinner", () => {
    expect(rows("Add a scarf to the dinner look")).toMatchInlineSnapshot(`
      [
        "Red scarf | On Ann’s outfit for Dinner at Doc Ponds, Fri, Mar 5",
        "  Dinner at Doc Ponds, Fri, Mar 5 / Dinner, Sat, Mar 6?",
      ]
    `);
  });

  it("dresses whoever is named", () => {
    expect(
      rows("I'm wearing the red dress to the spa and Sam is wearing his suit"),
    ).toMatchInlineSnapshot(`
      [
        "Red dress | Ann’s new outfit for Spa, Sat, Mar 6",
        "Blue suit | Sam’s new outfit for Spa, Sat, Mar 6",
      ]
    `);
    expect(
      rows("Wearing the red dress and gold heels to the spa, and Sam his suit"),
    ).toMatchInlineSnapshot(`
      [
        "Red dress and Gold heels | Ann’s new outfit for Spa, Sat, Mar 6",
        "Blue suit | Sam’s new outfit for Spa, Sat, Mar 6",
      ]
    `);
    expect(
      rows("I'm wearing the red dress and Sam the blue suit to the spa"),
    ).toMatchInlineSnapshot(`
      [
        "Red dress | Ann’s new outfit for Spa, Sat, Mar 6",
        "Blue suit | Sam’s new outfit for Spa, Sat, Mar 6",
      ]
    `);
    expect(rows("Wearing Sam Edelman heels to the spa")).toMatchInlineSnapshot(`
      [
        "Sam Edelman heels | Ann’s new outfit for Spa, Sat, Mar 6 | New on the packing list: Sam Edelman heels",
      ]
    `);
    expect(rows("Zoe is wearing the red dress to dinner")).toEqual([
      "? Nobody on this trip is called Zoe.",
    ]);
  });

  it("takes a suit apart that is not on the list", () => {
    expect(rows("I'm wearing a navy suit to the spa")).toMatchInlineSnapshot(`
      [
        "Navy suit jacket and Navy suit trousers | Ann’s new outfit for Spa, Sat, Mar 6 | New on the packing list: Navy suit jacket and Navy suit trousers",
      ]
    `);
  });
});

describe("changing a look", () => {
  it("swaps one piece, in the choice that is worn", () => {
    const text = "Snow boots instead of the black boots for skating";
    expect(rows(text)).toMatchInlineSnapshot(`
      [
        "Snow boots | not Black boots | On Ann’s outfit for Skating, Sat, Mar 6",
      ]
    `);
    expect(saving(text)).toMatchInlineSnapshot(`
      [
        {
          "do": "wear",
          "look": {
            "choice": 1,
            "id": "on-the-ice",
          },
          "made": [],
          "off": [
            "black-boots",
          ],
          "on": [
            "snow-boots",
          ],
          "to": null,
          "who": "ann",
        },
      ]
    `);
  });

  it("goes on with the look that was told", () => {
    expect(
      rows(
        "I'm wearing the black dress to the spa. And the scarf. No, the red dress. Take off the scarf",
      ),
    ).toMatchInlineSnapshot(`
      [
        "Red dress | Ann’s new outfit for Spa, Sat, Mar 6",
      ]
    `);
    expect(
      rows("I'm wearing a long dress to the spa. Make it green"),
    ).toMatchInlineSnapshot(`
      [
        "Green long dress | Ann’s new outfit for Spa, Sat, Mar 6 | New on the packing list: Green long dress",
      ]
    `);
  });

  it("takes off and puts on for a plan it names", () => {
    expect(
      rows(
        "Take the red dress off for dinner Friday. Put the scarf on for the spa. And Sam a blue suit to the spa",
      ),
    ).toMatchInlineSnapshot(`
      [
        "Red dress | Off Ann’s outfit for Dinner at Doc Ponds, Fri, Mar 5",
        "Red scarf | Ann’s new outfit for Spa, Sat, Mar 6",
        "Blue suit | Sam’s new outfit for Spa, Sat, Mar 6",
      ]
    `);
  });

  it("keeps what is said of one look in one row", () => {
    expect(
      rows(
        "Take the black boots off for skating. Wear the snow boots to skating",
      ),
    ).toMatchInlineSnapshot(`
      [
        "Snow boots | not Black boots | On Ann’s outfit for Skating, Sat, Mar 6",
      ]
    `);
  });

  it("means the plan that was just told by its name", () => {
    expect(
      rows("Dinner Sunday at 7. I'm wearing the red dress to dinner"),
    ).toMatchInlineSnapshot(`
      [
        "Dinner | Sun, Mar 7, 7 PM",
        "Red dress | Ann’s new outfit for Dinner, Sun, Mar 7",
      ]
    `);
  });

  it("finds the look by what comes off", () => {
    expect(
      rows("Actually wear the black dress instead of the red one"),
    ).toMatchInlineSnapshot(`
      [
        "Black dress | not Red dress | On Ann’s outfit for Dinner at Doc Ponds, Fri, Mar 5",
      ]
    `);
    expect(rows("Take off the beanie")).toMatchInlineSnapshot(`
      [
        "Wool beanie | Off Ann’s outfit for Skating, Sat, Mar 6",
      ]
    `);
  });

  it("puts all that is told of one look together", () => {
    const text =
      "Add the scarf to Friday's outfit. And wear the snow boots instead of the black boots";
    expect(saving(text)).toEqual([
      {
        do: "wear",
        look: { id: "doc-ponds", choice: null },
        to: null,
        who: "ann",
        on: ["red-scarf", "snow-boots"],
        off: ["black-boots"],
        made: [],
      },
    ]);
  });

  it("says so when there is nothing to do, or it can't be done", () => {
    expect(rows("I'm wearing the red dress to dinner Friday")).toEqual([
      "? In that outfit already.",
    ]);
    const [, docPonds] = PLANS;
    const [, , red] = THINGS;
    expect(
      rows("Add a scarf to Friday's outfit", {
        looks: [look("Doc Ponds", [docPonds], [[red]], { locked: true })],
      }),
    ).toEqual(["? That outfit is locked. Open its lock, then say it there."]);
    expect(
      hear("Add a scarf to Friday's outfit", {
        looks: [look("Doc Ponds", [docPonds], [[red]], { locked: true })],
      }).rest,
    ).toMatchObject([{ locked: "doc-ponds" }]);
    expect(rows("I'm wearing the red dress")).toEqual([
      "? Say what it is for, such as “to dinner on Friday”.",
    ]);
    expect(rows("Make an outfit for the spa")).toEqual([
      "? Say what goes on, such as “black dress and heels”.",
    ]);
  });
});

describe("changing how a piece looks", () => {
  it("names it as it looks now", () => {
    const text = "Make the red dress black velvet";
    expect(rows(text)).toMatchInlineSnapshot(`
      [
        "Black velvet dress | not Red dress | Looks like this from now on",
      ]
    `);
    expect(saving(text)).toEqual([
      {
        do: "restyle",
        id: "red-dress",
        name: "Black velvet dress",
        look: null,
      },
    ]);
  });

  it("goes on with it", () => {
    expect(
      rows("I'm wearing the red dress to the spa. Make it velvet"),
    ).toMatchInlineSnapshot(`
      [
        "Red dress | Ann’s new outfit for Spa, Sat, Mar 6",
        "Red velvet dress | not Red dress | Looks like this from now on",
      ]
    `);
  });

  it("asks which one, and says when it can't be drawn", () => {
    expect(
      rows("Make the boots tan. Make the red dress shiny"),
    ).toMatchInlineSnapshot(`
      [
        "Tan boots | not Black boots | Looks like this from now on",
        "  Black boots / Snow boots?",
        "? Red dress can’t be drawn as “shiny”.",
      ]
    `);
  });

  it("asks whether to change the piece or wear another", () => {
    expect(
      rows("Change the red dress to a green dress"),
    ).toMatchInlineSnapshot(`
      [
        "Green dress | not Red dress | Looks like this from now on",
        "  Change it to Green dress / Wear Green dress instead?",
      ]
    `);
    expect(
      rows("Change the red dress to the black dress"),
    ).toMatchInlineSnapshot(`
      [
        "Black dress | not Red dress | On Ann’s outfit for Dinner at Doc Ponds, Fri, Mar 5",
      ]
    `);
  });
});

it("counts looks, not the times one was spoken of", () => {
  const { heard } = hear(
    "Add the scarf to Friday's outfit. Wear the snow boots instead of the black boots. Pack a hat",
  );
  expect(
    savedWords(
      heard.map(({ may: [first] }) => first),
      facts().people,
    ),
  ).toBe("1 outfit dressed and 1 thing listed");
});
