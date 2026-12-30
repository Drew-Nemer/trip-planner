import { describe, expect, it } from "vitest";
import { EACH_PERSON } from "@/features/spaces/by-person";
import { parseQuickAdd } from "../quick-add";
import { fileItem } from "../words";
import {
  headingFor,
  joinSkies,
  type PlanFact,
  type Sky,
  skyFrom,
  skyFromUsual,
  type TripFacts,
} from "./facts";
import { isOneOf } from "./match";
import { type Asked, suggest } from "./suggest";
import { THINGS } from "./things";

const HER = "her";
const FRIEND = "friend";

function plan(title: string, more: Partial<PlanFact> = {}): PlanFact {
  return {
    title,
    category: "activity",
    location: null,
    travel_mode: null,
    goers: null,
    ...more,
  };
}
const flight = plan("Flight out", { category: "travel", travel_mode: "plane" });

const day = (low: number, high: number, code = 1, wet = 5) => ({
  low,
  high,
  code,
  wet,
});

/** Three days in the snow: a ski day, a hot tub, and a long drive. */
const VERMONT: TripFacts = {
  starts: "2027-01-01",
  days: 3,
  scene: "snowy-mountains",
  sky: skyFrom({
    fahrenheit: true,
    days: {
      "2027-01-01": day(15, 28),
      "2027-01-02": day(12, 24, 73, 70),
      "2027-01-03": day(9, 26),
    },
  }),
  plans: [
    plan("Drive up", { category: "travel", travel_mode: "drive" }),
    plan("Ski lesson"),
    plan("Hot tub"),
    plan("Dinner at the tavern", { category: "food" }),
  ],
  abroad: [],
  styling: [],
  earlier: [],
};

/** Eight days by the sea in June, by plane. */
const HARBOR: TripFacts = {
  ...VERMONT,
  starts: "2027-06-12",
  days: 8,
  scene: "harbor-city",
  sky: skyFrom({
    fahrenheit: true,
    days: {
      "2027-06-12": day(66, 84),
      "2027-06-13": day(64, 78, 63, 80),
    },
  }),
  plans: [flight, plan("Whale watching"), plan("Museum of fine arts")],
};

function ask(facts: TripFacts, more: Partial<Asked> = {}) {
  const found = suggest({
    facts,
    items: [],
    people: [{ id: HER, sex: "female" }],
    who: HER,
    ...more,
  });
  return {
    found,
    names: found.map((one) => one.name),
    get: (name: string) => found.find((one) => one.name === name),
  };
}
const listed = (
  name: string,
  quantity = 1,
  person_id: string | null = HER,
) => ({
  name,
  quantity,
  person_id,
});

describe("a winter weekend in the snow", () => {
  const { found, names, get } = ask(VERMONT);

  it("starts with what the cold asks for, and says why", () => {
    expect(names.slice(0, 5)).toEqual([
      "Winter coat",
      "Base layers",
      "Wool socks",
      "Snow boots",
      "Beanie",
    ]);
    expect(get("Winter coat")?.why).toBe("Down to 9°");
    expect(get("Snow boots")?.why).toBe("Snow on Sat, Jan 2");
    expect(get("Wool socks")).toMatchObject({
      quantity: 4,
      why: "4 pairs, down to 9°",
      typed: "4 Wool socks",
    });
    expect(names).toEqual(expect.arrayContaining(["Tights", "Scarf"]));
  });

  it("packs for the plans: skiing, the hot tub and the drive", () => {
    expect(get("Waterproof gloves")?.why).toBe("For Ski lesson");
    expect(get("Snow pants")?.why).toBe("For Ski lesson");
    expect(get("Swimsuit")?.why).toBe("For Hot tub");
    expect(get("Ice scraper")).toBeDefined();
    expect(names).not.toContain("Tickets");
  });

  it("knows snowmobiling, and a dinner to get ready for", () => {
    const { get } = ask({
      ...VERMONT,
      plans: [plan("Snowmobiling"), plan("Getting ready for dinner")],
    });
    expect(get("Snow pants")?.why).toBe("For Snowmobiling");
    expect(get("Waterproof gloves")?.why).toBe("For Snowmobiling");
    expect(get("Gloves")).toBeUndefined();
    expect(get("Heels")?.why).toBe("For Getting ready for dinner");
  });

  it("leaves out what is only for a plan someone doesn't go to", () => {
    const facts = {
      ...VERMONT,
      plans: [
        plan("Ski lesson", { goers: [FRIEND] }),
        plan("Hot tub", { goers: [HER, FRIEND] }),
      ],
    };
    const people = [
      { id: HER, sex: null },
      { id: FRIEND, sex: null },
    ];
    const namesFor = (who: string) => ask(facts, { people, who }).names;
    expect(namesFor(HER)).not.toContain("Snow pants");
    expect(namesFor(HER)).toContain("Swimsuit");
    expect(namesFor(FRIEND)).toContain("Snow pants");
    expect(namesFor(EACH_PERSON)).toContain("Snow pants");
  });

  it("offers one of each kind", () => {
    expect(names).not.toContain("Gloves");
    expect(names).not.toContain("Socks");
    expect(new Set(names).size).toBe(names.length);
    // Snow pants are no pants to wear to dinner.
    expect(names).toContain("Pants");
  });

  it("still brings a coat when the weather can't be read", () => {
    const { get } = ask({ ...VERMONT, sky: null });
    expect(get("Winter coat")?.why).toBe("For the snow");
    expect(get("Snow boots")?.why).toBe("For the snow");
    // Mountains without snow in the plans could be any time of year.
    const hills = ask({ ...VERMONT, sky: null, scene: "mountains", plans: [] });
    expect(hills.names).not.toContain("Winter coat");
  });

  it("keeps a reason short when a name is a whole sentence", () => {
    const { get } = ask(VERMONT, {
      items: [listed("Curling iron with the extra long cord")],
    });
    expect(get("Heat protectant")?.why).toBe("For the curling iron");
  });

  it("counts by the days", () => {
    expect(get("Underwear")?.why).toBe("3 days, 4 pairs");
    expect(get("Bras")?.why).toBe("2 for 3 days");
  });

  it("leaves summer at home", () => {
    for (const name of ["Sun hat", "Shorts", "Sandals", "Polo shirts"]) {
      expect(names).not.toContain(name);
    }
  });

  it("has the everyday things too", () => {
    expect(names).toEqual(
      expect.arrayContaining([
        "Toothbrush",
        "Toothpaste",
        "Body wash",
        "Body lotion",
        "Face moisturizer",
        "Toner",
        "Hairbrush",
        "Blow dryer",
        "Straightener",
        "Hot comb",
        "Hairspray",
        "Sleep mask",
        "Band-aids",
        "Glasses",
        "Charging blocks",
        "Cables",
        "Sneakers",
        "Umbrella",
      ]),
    );
  });

  it("still knows the cold when no forecast came", () => {
    const { names } = ask({ ...VERMONT, sky: null });
    expect(names).toEqual(
      expect.arrayContaining(["Base layers", "Snow boots", "Snow pants"]),
    );
  });

  it("can be added as typed, whatever it offers", () => {
    for (const { typed, name, quantity } of found) {
      expect(parseQuickAdd(typed)).toEqual([{ name, quantity }]);
    }
  });
});

describe("what is there already", () => {
  it("is not offered again, also by another name", () => {
    const { names } = ask(VERMONT, {
      items: [
        listed("Black puffer coat"),
        listed("travel toothbrush"),
        listed("Hair-dryer"),
        listed("Thermals", 2),
        listed("Shampoo and body wash", 1, null),
      ],
    });
    for (const name of [
      "Winter coat",
      "Toothbrush",
      "Blow dryer",
      "Base layers",
      "Shampoo",
      "Body wash",
    ]) {
      expect(names).not.toContain(name);
    }
    expect(names).toContain("Toothpaste");
  });

  it("is told apart from what only sounds like it", () => {
    const { names } = ask(VERMONT, {
      items: [
        listed("Toothbrush charger"),
        listed("Snow pants"),
        listed("Shoes for the snow"),
      ],
    });
    expect(names).toEqual(
      expect.arrayContaining(["Toothbrush", "Pants", "Snow boots"]),
    );
  });

  it("is topped up when there are far too few", () => {
    const few = ask(HARBOR, { items: [listed("Socks")] });
    expect(few.get("Socks")).toMatchObject({
      quantity: 9,
      why: "8 more for 8 days",
    });
    const others = ask(HARBOR, { items: [listed("Ankle socks", 2)] });
    expect(others.names).not.toContain("Socks");
    expect(others.get("Ankle socks")).toMatchObject({
      typed: "9 Ankle socks",
      why: "7 more for 8 days",
    });
    // A friend's are not hers to pack more of.
    const friends = ask(HARBOR, {
      items: [listed("Ankle socks", 2, null)],
    });
    expect(friends.get("Socks")?.quantity).toBe(7);
    const tops = ask(HARBOR, { items: [listed("Black top")] });
    expect(tops.get("T-shirts")?.quantity).toBe(6);
    const half = ask(HARBOR, { items: [listed("Socks", 5)] });
    expect(half.names).not.toContain("Socks");
  });

  it("makes for fewer warm socks beside plain ones", () => {
    const { get } = ask(VERMONT, { items: [listed("Socks", 2)] });
    expect(get("Wool socks")?.quantity).toBe(2);
  });

  it("counts a dress as something to wear", () => {
    const { get } = ask(HARBOR, { items: [listed("Red dress", 2)] });
    expect(get("T-shirts")).toMatchObject({ quantity: 5, why: "5 for 8 days" });
  });

  it("asks for what goes with it", () => {
    const { get, names } = ask(HARBOR, {
      items: [listed("Strapless dress"), listed("Laptop")],
    });
    expect(get("Strapless bra")?.why).toBe("For the strapless dress");
    expect(get("Laptop charger")?.why).toBe("For the laptop");
    expect(names).not.toContain("Camera charger");
  });
});

describe("a warm week by the sea", () => {
  const { names, get } = ask(HARBOR);

  it("packs for sun, rain and the flight", () => {
    expect(get("Sunscreen")).toMatchObject({ why: "Up to 84°", shared: true });
    expect(get("Umbrella")?.why).toBe("Rain on Sun, Jun 13");
    expect(get("ID")?.why).toBe("For the flight");
    expect(get("Motion sickness pills")?.why).toBe("For Whale watching");
    expect(get("Sneakers")?.why).toBe("For Museum of fine arts");
    expect(names).toContain("Sun hat");
    expect(names).not.toContain("Winter coat");
    expect(names).not.toContain("Driver's license");
  });

  it("counts eight days and nine pairs, and stops counting on a long trip", () => {
    expect(get("Socks")?.why).toBe("8 days, 9 pairs");
    expect(ask({ ...HARBOR, days: 14 }).get("Socks")?.quantity).toBe(10);
  });

  it("packs light when only a carry-on comes along", () => {
    const { get } = ask(HARBOR, { bags: ["carry_on", "handbag"] });
    expect(get("Zip bag for liquids")?.why).toBe("Carry-on: up to 3.4 oz");
    expect(get("Underwear")?.why).toBe("6 pairs, carry-on");
    const sorted = ask(HARBOR, { bags: ["carry_on", "zip_bag"] });
    expect(sorted.names).not.toContain("Zip bag for liquids");
    const checked = ask(HARBOR, { bags: ["carry_on", "suitcase"] });
    expect(checked.get("Underwear")?.why).toBe("8 days, 9 pairs");
    // By car there is room for more.
    const drive = ask({ ...HARBOR, plans: [] }, { bags: ["carry_on"] });
    expect(drive.get("Underwear")?.quantity).toBe(9);
  });

  it("asks for papers and plugs abroad", () => {
    const { get, names } = ask({
      ...HARBOR,
      abroad: [{ town: "Lisbon", otherPlugs: true }],
    });
    expect(get("Passport")?.why).toBe("Lisbon is abroad");
    expect(get("Plug adapter")?.why).toBe("Other sockets");
    expect(names).not.toContain("ID");
  });
});

describe("work, and a night out", () => {
  const work = { ...HARBOR, plans: [flight, plan("Client meeting")] };

  it("dresses for the meeting by who is going", () => {
    const his = ask(work, { people: [{ id: HER, sex: "male" }] });
    expect(his.names).toEqual(
      expect.arrayContaining([
        "Laptop",
        "Dress shoes",
        "Blazer",
        "Polo shirts",
      ]),
    );
    expect(his.names).not.toContain("Bras");
    const hers = ask(work);
    expect(hers.names).toContain("Laptop");
    expect(hers.names).not.toContain("Polo shirts");
  });

  it("reads how a look wants its hair", () => {
    const { get } = ask({
      ...HARBOR,
      styling: [{ personId: HER, text: "Loose waves, red lip" }],
    });
    expect(get("Curling iron")?.why).toBe("For loose waves");
    expect(get("Lipstick")?.why).toBe("For red lip");
  });
});

describe("who is packing", () => {
  const people = [
    { id: HER, sex: null },
    { id: FRIEND, sex: null },
  ];

  it("does not guess for someone it knows nothing about", () => {
    const { found, get } = ask(VERMONT, { people });
    expect(get("Bras")?.often).toBe("women");
    expect(get("Undershirts")?.often).toBe("men");
    // They stand last, under a heading of their own.
    const first = found.findIndex((one) => one.often);
    expect(found.slice(first).every((one) => one.often)).toBe(true);
  });

  it("goes by what someone packs, whatever the profile says", () => {
    const { get, names } = ask(VERMONT, {
      people: [{ id: HER, sex: "male" }],
      items: [listed("Red dress")],
    });
    expect(get("Tights")?.often).toBeNull();
    expect(names).toContain("Belt");
  });

  it("tells two people's things apart", () => {
    const items = [
      listed("Toothbrush", 1, FRIEND),
      listed("Toothpaste", 1, FRIEND),
    ];
    const { names } = ask(VERMONT, { people, items });
    expect(names).toContain("Toothbrush");
    // One tube does for both.
    expect(names).not.toContain("Toothpaste");
    expect(ask(VERMONT, { people, items, who: FRIEND }).names).not.toContain(
      "Toothbrush",
    );
    expect(ask(VERMONT, { people, items, who: EACH_PERSON }).names).toContain(
      "Toothbrush",
    );
  });

  it("offers only what can be shared for the shared things", () => {
    const { found, names } = ask(VERMONT, { people, who: null });
    expect(found.every((one) => one.shared)).toBe(true);
    expect(names).toEqual(expect.arrayContaining(["Toothpaste", "Snacks"]));
  });
});

describe("turned down, and small bags", () => {
  it("keeps away what was turned down, and offers the next best", () => {
    const { names } = ask(VERMONT, { turnedDown: ["wool socks", "Beanie"] });
    expect(names).not.toContain("Wool socks");
    expect(names).not.toContain("Beanie");
    expect(names).toContain("Socks");
  });

  it("keeps to the kinds a bag is for", () => {
    const { found } = ask(VERMONT, { keep: ["toiletries", "beauty/makeup"] });
    expect(found.length).toBeGreaterThan(8);
    for (const { name } of found) {
      const { category, kind } = fileItem(name);
      expect(category === "toiletries" || kind === "makeup").toBe(true);
    }
  });
});

describe("what was packed before", () => {
  const before = (name: string, person_id: string | null = HER) => ({
    name,
    person_id,
    town: "Stowe",
  });

  it("comes back sooner, with where it went", () => {
    const { get, found } = ask(
      { ...VERMONT, earlier: [before("Toner"), before("Rose water mist")] },
      { items: [] },
    );
    expect(get("Toner")?.why).toBe("You took it to Stowe");
    const usual = found.filter((one) => one.group === "usual");
    expect(usual.map((one) => one.name)).toContain("Toner");
  });

  it("brings back beauty things of her own, and no clothes", () => {
    const earlier = [
      before("Vitamin C serum"),
      before("Green velvet blazer"),
      before("Blue summer dress"),
    ];
    const { names } = ask({ ...VERMONT, earlier });
    expect(names).toContain("Vitamin C serum");
    expect(names).not.toContain("Green velvet blazer");
    expect(names).not.toContain("Blue summer dress");
  });

  it("never names a medicine", () => {
    const { names } = ask({
      ...VERMONT,
      earlier: [before("Ibuprofen"), before("Blood pressure pills")],
    });
    expect(names).not.toContain("Ibuprofen");
    expect(names).not.toContain("Blood pressure pills");
    expect(names).toContain("Medication");
  });

  it("leaves the season's things to the season", () => {
    const { names } = ask({ ...HARBOR, earlier: [before("Hand warmers")] });
    expect(names).not.toContain("Hand warmers");
  });
});

describe("a trip with nothing in it yet", () => {
  it("still offers what every trip needs, with no reasons made up", () => {
    const { names, found } = ask({
      ...VERMONT,
      scene: "countryside",
      sky: null,
      plans: [],
    });
    expect(names).toEqual(
      expect.arrayContaining(["Underwear", "Socks", "Toothbrush"]),
    );
    expect(found.every((one) => one.group === "everyday")).toBe(true);
  });
});

describe("the list of things", () => {
  it("is known to the packing words, so that nothing lands under Other", () => {
    // Asked of the packing words; see `words.ts`.
    const missing = [
      "Bag for wet things",
      "Notebook",
      "Zip bag for liquids",
      "Ice scraper",
      "Tissues",
    ];
    const other = THINGS.filter(
      ({ name }) => fileItem(name).category === "other",
    ).map(({ name }) => name);
    expect(other.filter((name) => !missing.includes(name))).toEqual([]);
  });

  it("only names kinds that exist", () => {
    const kinds = new Set(THINGS.flatMap((thing) => thing.kinds ?? []));
    expect([...kinds].sort()).toEqual([
      "clothing/bottoms",
      "clothing/dresses",
      "clothing/sleepwear",
      "clothing/tops",
    ]);
    expect(fileItem("Jeans").kind).toBe("bottoms");
    expect(fileItem("Red dress").kind).toBe("dresses");
    expect(fileItem("Nightgown").kind).toBe("sleepwear");
    expect(fileItem("T-shirt").kind).toBe("tops");
  });
});

describe("matching names", () => {
  it("goes by what a name ends in", () => {
    expect(isOneOf(["Socks"], "Fuzzy sock")).toBe(true);
    expect(isOneOf(["Umbrella"], "2 umbrellas")).toBe(true);
    expect(isOneOf(["Flip flops"], "Flip-flops")).toBe(true);
    expect(isOneOf(["Driver's license"], "Driver’s license")).toBe(true);
    expect(isOneOf(["Shampoo"], "Shampoo (travel size)")).toBe(true);
    expect(isOneOf(["Shampoo"], "Shampoo bag")).toBe(false);
    expect(isOneOf(["Brush"], "Toothbrush")).toBe(false);
    expect(isOneOf([], "Socks")).toBe(false);
  });
});

describe("the weather of a trip", () => {
  it("compares in one unit and speaks the place's own", () => {
    const lisbon = skyFrom({
      fahrenheit: false,
      days: { "2027-06-12": day(16, 29) },
    });
    expect(lisbon).toMatchObject({ coldest: "Down to 16°", high: 84.2 });
    expect(skyFrom({ days: { "2027-06-12": day(16, 29) } })).toBeNull();
    expect(skyFrom({ fahrenheit: true, days: {} })).toBeNull();
  });

  it("does not pack for rain that will hardly come", () => {
    const sky = skyFrom({
      fahrenheit: true,
      days: { "2027-06-12": day(60, 75, 61, 20) },
    });
    expect(sky?.rain).toBeNull();
  });

  it("goes by earlier years when the trip is far away", () => {
    const usual = skyFromUsual(
      { low: 17, high: 29, fahrenheit: true, rainy: 0.1, snowy: 0.4 },
      "2027-02-12",
    );
    expect(usual).toMatchObject({
      coldest: "Nights near 17° in February",
      snow: "Often snow in February",
      rain: null,
    });
    expect(ask({ ...VERMONT, plans: [], sky: usual }).names).toEqual(
      expect.arrayContaining(["Winter coat", "Snow boots"]),
    );
  });

  it("takes the coldest and the warmest of the stops", () => {
    const [mild, cold] = [VERMONT.sky, HARBOR.sky] as [Sky, Sky];
    expect(joinSkies([mild, cold])).toMatchObject({
      coldest: "Down to 9°",
      warmest: "Up to 84°",
    });
    expect(joinSkies([])).toBeNull();
  });
});

describe("what it is all for", () => {
  it("names the place and the month", () => {
    expect(headingFor(HARBOR)).toBe("For a harbor in June");
    expect(headingFor(VERMONT)).toBe("For snowy mountains in January");
    expect(headingFor({ ...HARBOR, scene: "countryside" })).toBe(
      "For 8 days in June",
    );
  });
});
