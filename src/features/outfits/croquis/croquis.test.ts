import { describe, expect, it } from "vitest";
import { GARMENT_SUGGESTIONS, slotTyped } from "../garments";
import {
  BUILDS_OFFERED,
  type CroquisSlot,
  drawFigure,
  type HAIR_STYLES,
  type Look,
  lookFor,
  stylingFor,
} from "./croquis";

function look(name: string, slot: CroquisSlot): Look {
  const found = lookFor(name, slot);
  if (!found) throw new Error(`"${name}" was not drawn`);
  return found;
}

describe("lookFor", () => {
  it("reads the cut and length of trousers", () => {
    expect(look("Black wide-leg pants", "bottom")).toMatchObject({
      draw: "pants",
      leg: "wide",
      length: "full",
      color: "#27221f",
      colorKnown: true,
    });
    expect(look("flare jeans", "bottom")).toMatchObject({ leg: "flare" });
    expect(look("grey joggers", "bottom")).toMatchObject({ leg: "jogger" });
    expect(look("denim shorts", "bottom")).toMatchObject({ length: "short" });
  });

  it("draws blue jeans as denim, and black jeans as black", () => {
    expect(look("Blue jeans", "bottom").color).toBe("#55769e");
    expect(look("Black jeans", "bottom").color).toBe("#27221f");
  });

  it("reads the neck, sleeves, fit and length of a top", () => {
    expect(look("cream cropped sweater", "top")).toMatchObject({
      draw: "top",
      length: "crop",
      sleeve: "long",
      knit: true,
    });
    expect(look("black turtleneck", "top")).toMatchObject({
      neck: "turtle",
      fit: "fitted",
    });
    expect(look("white tee", "top")).toMatchObject({ sleeve: "short" });
    expect(look("oversized button-down shirt", "top")).toMatchObject({
      neck: "collar",
      fit: "oversized",
    });
  });

  it("reads skirts and dresses", () => {
    expect(look("pink pleated mini skirt", "bottom")).toMatchObject({
      draw: "skirt",
      shape: "pleated",
      length: "mini",
    });
    expect(look("Little black dress", "dress")).toMatchObject({
      draw: "dress",
      length: "mini",
    });
    expect(look("floral maxi dress", "dress")).toMatchObject({
      length: "maxi",
      print: "floral",
    });
    expect(look("olive jumpsuit", "dress")).toMatchObject({ draw: "jumpsuit" });
  });

  it("draws swimwear as swimwear, not as a T-shirt", () => {
    expect(look("Swimsuit", "dress")).toMatchObject({
      draw: "swim",
      style: "onepiece",
      neck: "scoop",
    });
    expect(look("Strapless bathing suit", "dress")).toMatchObject({
      draw: "swim",
      style: "onepiece",
      neck: "strapless",
    });
    expect(look("High-waisted halter bikini", "dress")).toMatchObject({
      draw: "swim",
      style: "bikini",
      neck: "halter",
      rise: "high",
    });
    expect(look("Bikini top", "top")).toMatchObject({ style: "top" });
    expect(look("Bikini bottoms", "bottom")).toMatchObject({
      style: "bottoms",
    });
    expect(look("Swim trunks", "bottom")).toMatchObject({
      draw: "pants",
      length: "mid",
    });
    expect(look("Swim shirt", "top")).toMatchObject({ draw: "top" });
  });

  it("reads pajamas and matching sets as two pieces", () => {
    expect(look("Silk pajamas", "dress")).toMatchObject({
      draw: "set",
      neck: "collar",
      buttons: true,
      bottom: "trousers",
      material: "satin",
    });
    expect(look("Plaid pajama short set", "dress")).toMatchObject({
      draw: "set",
      sleeve: "short",
      bottom: "shorts",
    });
    expect(look("Skirt set", "dress")).toMatchObject({ bottom: "skirt" });
    expect(look("Grey tracksuit", "dress")).toMatchObject({
      draw: "set",
      leg: "jogger",
      buttons: false,
    });
    expect(look("Snowsuit", "dress")).toMatchObject({ draw: "jumpsuit" });
    expect(look("Nightgown", "dress")).toMatchObject({
      draw: "dress",
      length: "midi",
    });
    expect(look("Robe", "layer")).toMatchObject({
      style: "coat",
      belted: true,
    });
  });

  it("tells coats, puffers and blazers apart", () => {
    expect(look("long camel coat", "layer")).toMatchObject({
      style: "coat",
      length: "long",
    });
    expect(look("red puffer jacket", "layer")).toMatchObject({
      style: "puffer",
    });
    expect(look("puffer vest", "layer")).toMatchObject({ sleeves: false });
    expect(look("navy blazer", "layer")).toMatchObject({ style: "blazer" });
  });

  it("pulls a hoodie on instead of wearing it open", () => {
    expect(look("oversized grey hoodie", "layer")).toMatchObject({
      draw: "top",
      hood: true,
    });
  });

  it("draws a piece in its usual colour when none is named", () => {
    const color = (name: string, slot: CroquisSlot) => look(name, slot).color;
    expect(color("boots", "shoes")).toBe(color("brown boots", "shoes"));
    expect(color("coat", "layer")).toBe(color("camel coat", "layer"));
    expect(color("sweater", "top")).toBe(color("grey sweater", "top"));
    expect(color("trousers", "bottom")).toBe(color("black trousers", "bottom"));
    expect(color("jeans", "bottom")).toBe(color("blue jeans", "bottom"));
  });

  it("leaves nothing half coloured that can be suggested", () => {
    // These bring a colour of their own where the drawing needs one.
    const own = /glasses|goggles|pearl/i;
    for (const name of GARMENT_SUGGESTIONS) {
      const read = lookFor(name, slotTyped(name, "top"));
      if (read && !own.test(name)) expect(read.colorKnown, name).toBe(true);
    }
  });

  it("leaves out what is never drawn", () => {
    expect(lookFor("slippers bag", "under")).toBeNull();
    expect(lookFor("phone charger", "extra")).toBeNull();
  });

  it("reads what is worn underneath", () => {
    expect(look("black bra", "under")).toMatchObject({
      draw: "bra",
      straps: true,
      under: true,
    });
    expect(look("strapless bra", "under")).toMatchObject({ straps: false });
    expect(look("underwear", "under")).toMatchObject({
      draw: "briefs",
      rise: "low",
      colorKnown: true,
    });
    expect(look("high-waisted briefs", "under")).toMatchObject({
      rise: "high",
    });
    expect(look("shapewear shorts", "under")).toMatchObject({
      draw: "shapewear",
      style: "shorts",
    });
    expect(look("pantyhose", "under").draw).toBe("tights");
    expect(look("black dress", "dress").under).toBeUndefined();
  });
});

describe("how a piece is worn", () => {
  it("tucks a top in, or leaves it out, when the name says so", () => {
    expect(look("white shirt tucked in", "top")).toMatchObject({
      length: "waist",
    });
    expect(look("fitted tee untucked", "top")).toMatchObject({ length: "hip" });
    expect(look("oxford shirt, sleeves rolled", "top")).toMatchObject({
      sleeve: "elbow",
    });
  });

  it("wears a coat open unless it is done up", () => {
    expect(look("camel coat", "layer")).toMatchObject({ closed: false });
    expect(look("camel coat buttoned", "layer")).toMatchObject({
      closed: true,
    });
    expect(look("puffer jacket unzipped", "layer")).toMatchObject({
      closed: false,
    });
    expect(look("blazer draped over the shoulders", "layer")).toMatchObject({
      style: "blazer",
      sleeves: false,
    });
  });
});

describe("stylingFor", () => {
  const usual = { style: "curly", color: "#221d1c" } as const;

  it("keeps a person's usual hair when the note says nothing about hair", () => {
    expect(stylingFor("", usual).hair).toEqual(usual);
    // Make-up colours are not hair colours.
    expect(stylingFor("red lip, pink blush, black liner", usual).hair).toEqual(
      usual,
    );
  });

  it("lets one outfit change the hair, as a wig or a style does", () => {
    expect(stylingFor("blonde bob wig", usual).hair).toEqual({
      style: "bob",
      color: "#dcbd7c",
    });
    expect(stylingFor("pink wig, red lip", usual)).toEqual({
      hair: { style: "curly", color: "#e58fa9" },
      lips: "#b3262b",
    });
    expect(stylingFor("slicked back bun", usual).hair).toEqual({
      style: "bun",
      color: usual.color,
    });
    expect(stylingFor("hair down and straight", usual).hair?.style).toBe(
      "long",
    );
  });

  it("knows the finer styles by name", () => {
    const style = (note: string) => stylingFor(note).hair?.style;
    expect(style("space buns, glitter")).toBe("space-buns");
    expect(style("half-up with a ribbon")).toBe("half-up");
    expect(style("messy top knot")).toBe("top-knot");
    expect(style("low bun, pearl earrings")).toBe("low-bun");
    expect(style("blonde lob wig")).toBe("lob");
    expect(style("side braid")).toBe("side-braid");
    expect(style("long wavy hair")).toBe("wavy");
    expect(style("bob with bangs")).toBe("bob");
    // A fringed jacket is not a hairstyle.
    expect(style("suede fringe jacket, red lip")).not.toBe("bob");
  });

  it("reads hair and lips from a styling note", () => {
    expect(stylingFor("sleek bun, red lip")).toEqual({
      hair: { style: "bun", color: "#4a3024" },
      lips: "#b3262b",
    });
    expect(stylingFor("blonde ponytail").hair).toEqual({
      style: "ponytail",
      color: "#dcbd7c",
    });
  });
});

describe("drawFigure", () => {
  const wardrobe: [string, CroquisSlot][] = [
    ["white tank top", "top"],
    ["striped long sleeve tee", "top"],
    ["silk cami", "top"],
    ["strapless top", "top"],
    ["square neck bodysuit", "top"],
    ["v-neck sweater", "top"],
    ["black leggings", "bottom"],
    ["cream wide-leg trousers", "bottom"],
    ["dark wash flare jeans", "bottom"],
    ["grey joggers", "bottom"],
    ["bermuda shorts", "bottom"],
    ["capri pants", "bottom"],
    ["pencil skirt", "bottom"],
    ["pleated midi skirt", "bottom"],
    ["maxi skirt", "bottom"],
    ["slip dress", "dress"],
    ["sweater dress", "dress"],
    ["shirt dress", "dress"],
    ["romper", "dress"],
    ["matching set", "dress"],
    ["skirt set", "dress"],
    ["pajamas", "dress"],
    ["nightgown", "dress"],
    ["swimsuit", "dress"],
    ["halter bikini", "dress"],
    ["sweetheart bikini", "dress"],
    ["bandeau bikini top", "top"],
    ["bikini bottoms", "bottom"],
    ["trench coat", "layer"],
    ["cropped denim jacket", "layer"],
    ["long cardigan", "layer"],
    ["parka", "layer"],
    ["poncho", "layer"],
    ["zip-up hoodie", "layer"],
    ["white sneakers", "shoes"],
    ["ankle boots", "shoes"],
    ["knee-high boots", "shoes"],
    ["snow boots", "shoes"],
    ["hiking boots", "shoes"],
    ["heels", "shoes"],
    ["sandals", "shoes"],
    ["loafers", "shoes"],
    ["crossbody bag", "bag"],
    ["tote bag", "bag"],
    ["clutch", "bag"],
    ["backpack", "bag"],
    ["purse", "bag"],
    ["black tights", "under"],
    ["wool socks", "under"],
    ["beanie", "accessory"],
    ["sun hat", "accessory"],
    ["baseball cap", "accessory"],
    ["plaid scarf", "accessory"],
    ["sunglasses", "accessory"],
    ["belt", "accessory"],
    ["gold necklace", "accessory"],
    ["gold hoops", "accessory"],
    ["pearl earrings", "accessory"],
    ["watch", "accessory"],
    ["gloves", "accessory"],
    ["mittens", "accessory"],
    ["pearl studs", "accessory"],
    ["headband", "accessory"],
    ["tie", "accessory"],
  ];

  it("draws every kind of piece as a clean path", () => {
    for (const [name, slot] of wardrobe) {
      const shapes = drawFigure([look(name, slot)]);
      // One line round her, her face, and the piece on top.
      expect(shapes.length, name).toBeGreaterThan(12);
      for (const shape of shapes)
        expect(shape.d, name).toMatch(/^M[-\d. CaZ]+$/);
    }
  });

  it("draws every hairstyle", () => {
    for (const note of ["bun", "ponytail", "braids", "bob", "pixie", "curls"])
      for (const shape of drawFigure([], stylingFor(note)))
        expect(shape.d, note).toMatch(/^M[-\d. CaZ]+$/);
  });

  it("draws each build from the same pieces", () => {
    const looks = [look("black dress", "dress"), look("camel coat", "layer")];
    const regular = drawFigure(looks);
    expect(drawFigure(looks, { build: "regular" })).toEqual(regular);
    for (const build of BUILDS_OFFERED.filter((name) => name !== "regular")) {
      const shapes = drawFigure(looks, { build });
      expect(shapes).toHaveLength(regular.length);
      expect(shapes).not.toEqual(regular);
      for (const shape of shapes)
        expect(shape.d, build).toMatch(/^M[-\d. CaZ]+$/);
    }
  });

  it("shows a bra, underwear and shapewear only in the under layer", () => {
    const looks = [
      look("black dress", "dress"),
      look("camel coat", "layer"),
      look("black tights", "under"),
      look("black bra", "under"),
      look("underwear", "under"),
    ];
    const pieces = (shapes: { piece?: number }[]) =>
      [...new Set(shapes.map((shape) => shape.piece))]
        .filter((piece) => piece !== undefined)
        .sort();
    expect(pieces(drawFigure(looks))).toEqual([0, 1, 2]);
    expect(pieces(drawFigure(looks, { layer: "under" }))).toEqual([2, 3, 4]);
  });

  it("puts a coat over a dress, and the dress over the body", () => {
    const dress = look("red dress", "dress");
    const coat = look("camel coat", "layer");
    const fills = drawFigure([coat, dress])
      .map((shape) => shape.fill)
      .filter((fill) => fill === dress.color || fill === coat.color);
    expect(fills.indexOf(dress.color)).toBeLessThan(fills.indexOf(coat.color));
  });
});

describe("hats and head coverings", () => {
  const styleOf = (name: string) => {
    const look = lookFor(name, "accessory");
    return look?.draw === "accessory" ? look.style : null;
  };

  it("tells them apart by name", () => {
    expect(styleOf("Black beanie")).toBe("beanie");
    expect(styleOf("Cream pom-pom beanie")).toBe("pom-beanie");
    expect(styleOf("Plaid trapper hat")).toBe("trapper");
    expect(styleOf("Pink earmuffs")).toBe("earmuffs");
    expect(styleOf("Red beret")).toBe("beret");
    expect(styleOf("Silk headscarf")).toBe("headscarf");
    expect(styleOf("Navy hijab")).toBe("hijab");
    expect(styleOf("Straw sun hat")).toBe("wide-brim");
    expect(styleOf("Yankees cap")).toBe("cap");
    expect(styleOf("Bucket hat")).toBe("bucket-hat");
    expect(styleOf("Grey wool scarf")).toBe("scarf");
    expect(styleOf("Pom pom earrings")).toBe("earrings");
  });

  const hairOf = (name: string, style: (typeof HAIR_STYLES)[number]) => {
    const hat = lookFor(name, "accessory");
    if (!hat) throw new Error(`${name} is not drawn`);
    return drawFigure([hat], { hair: { style, color: "#a8502e" } }).filter(
      (shape) => shape.fill === "#a8502e",
    );
  };

  it("shows no hair under a hijab", () => {
    expect(hairOf("Navy hijab", "long")).toEqual([]);
  });

  it("brings hair worn high down under a hat, but not under earmuffs", () => {
    expect(hairOf("Black beanie", "top-knot")).toEqual(
      hairOf("Black beanie", "low-bun"),
    );
    expect(hairOf("Pink earmuffs", "top-knot")).not.toEqual(
      hairOf("Pink earmuffs", "low-bun"),
    );
  });
});
