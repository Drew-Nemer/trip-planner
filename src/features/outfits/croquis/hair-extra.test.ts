import { describe, expect, it } from "vitest";
import { EXTRA_HAIR, HEAD_COVERINGS } from "./hair-extra";

type Entry = { back?: string[]; front: string[]; lines?: string[] };

const hair = Object.entries(EXTRA_HAIR);
const coverings = Object.entries(HEAD_COVERINGS);
const everything: [string, Entry][] = [...hair, ...coverings];

const filled = (entry: Entry) => [...(entry.back ?? []), ...entry.front];
const paths = (entry: Entry) => [...filled(entry), ...(entry.lines ?? [])];

/** Every point a path names, curve handles included, as [x, y]. */
function points(d: string): [number, number][] {
  const numbers = (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  const found: [number, number][] = [];
  for (let i = 0; i + 1 < numbers.length; i += 2)
    found.push([numbers[i], numbers[i + 1]]);
  return found;
}

describe("EXTRA_HAIR", () => {
  it("offers the eleven extra hairstyles", () => {
    expect(Object.keys(EXTRA_HAIR).sort()).toEqual([
      "afro",
      "fringe",
      "half-up",
      "lob",
      "locs",
      "low-bun",
      "pixie",
      "side-braid",
      "space-buns",
      "top-knot",
      "wavy",
    ]);
  });

  it("gives every hairstyle a label and something to paint", () => {
    for (const [key, style] of hair) {
      expect(style.label.trim(), key).not.toBe("");
      expect(filled(style).length, key).toBeGreaterThan(0);
    }
  });

  it("covers the crown and the width of the skull in front", () => {
    for (const [key, style] of hair) {
      const covered = style.front.some((d) => {
        const drawn = points(d);
        const xs = drawn.map(([x]) => x);
        const ys = drawn.map(([, y]) => y);
        return (
          Math.min(...ys) <= 13 &&
          Math.min(...xs) <= 101 &&
          Math.max(...xs) >= 139
        );
      });
      expect(covered, key).toBe(true);
    }
  });

  it("keeps a fringe above the brows", () => {
    const lowest = Math.max(
      ...points(EXTRA_HAIR.fringe.front[0])
        .filter(([x]) => x > 106 && x < 134)
        .map(([, y]) => y),
    );
    expect(lowest).toBeGreaterThan(30);
    expect(lowest).toBeLessThan(38);
  });
});

describe("HEAD_COVERINGS", () => {
  const samples: Record<string, string[]> = {
    "pom-beanie": ["cream pom beanie", "bobble hat", "beanie with pom-pom"],
    trapper: ["trapper hat", "faux fur ushanka", "hat with ear flaps"],
    earmuffs: ["earmuffs", "fluffy ear muffs"],
    beret: ["black wool beret", "red beret"],
    headscarf: ["silk headscarf", "head scarf", "floral kerchief"],
    hijab: ["hijab", "black jersey hijab"],
    "wide-brim": ["wide-brim hat", "straw sun hat", "camel fedora"],
    cap: ["baseball cap", "navy ball cap", "white cap"],
  };

  it("offers the eight coverings, each with samples to test", () => {
    expect(Object.keys(HEAD_COVERINGS).sort()).toEqual(
      Object.keys(samples).sort(),
    );
  });

  it("gives every covering a label and something to paint in front", () => {
    for (const [key, covering] of coverings) {
      expect(covering.label.trim(), key).not.toBe("");
      expect(covering.front.length, key).toBeGreaterThan(0);
    }
  });

  it("knows each covering by its usual names", () => {
    for (const [key, covering] of coverings) {
      for (const name of samples[key])
        expect(covering.match.test(name), `${key}: ${name}`).toBe(true);
    }
  });

  it("matches a name to one covering only", () => {
    const names = [
      ...Object.values(samples).flat(),
      "trapper cap",
      "cap with a pom",
      "hijab cap",
      "pom-pom beret",
    ];
    for (const name of names) {
      const matched = coverings
        .filter(([, covering]) => covering.match.test(name))
        .map(([key]) => key);
      expect(matched, name).toHaveLength(1);
    }
  });

  it("leaves other pieces alone", () => {
    const others = [
      "wool socks",
      "cream beanie",
      "plaid scarf",
      "neckerchief",
      "red bandana",
      "pom pom earrings",
      "aviator sunglasses",
      "headband",
      "bucket hat",
      "leather gloves",
    ];
    for (const name of others) {
      for (const [key, covering] of coverings)
        expect(covering.match.test(name), `${key}: ${name}`).toBe(false);
    }
  });

  it("can be tested again and again", () => {
    for (const [key, covering] of coverings) {
      // A global or sticky pattern would remember where it last matched.
      expect(covering.match.global, key).toBe(false);
      expect(covering.match.sticky, key).toBe(false);
    }
  });
});

describe("the path data", () => {
  it("names every piece in kebab-case", () => {
    for (const [key] of everything) expect(key).toMatch(/^[a-z]+(-[a-z]+)*$/);
  });

  it("is written as absolute moves and curves only", () => {
    // "M x y", then "C" with three points, the form the figure's own paths
    // take: it is what lets a build widen them point by point.
    const number = "-?\\d+(?:\\.\\d)?";
    const point = `${number} ${number}`;
    const outline = new RegExp(
      `^(?:M${point}(?:C${point} ${point} ${point})+Z?)+$`,
    );
    for (const [key, entry] of everything) {
      for (const d of paths(entry)) {
        expect(d.startsWith("M"), key).toBe(true);
        expect(d, key).toMatch(/^[MCZ\d .-]+$/);
        expect(d, key).toMatch(outline);
      }
    }
  });

  it("closes what is filled and leaves the thin lines open", () => {
    for (const [key, entry] of everything) {
      for (const d of filled(entry)) expect(d.endsWith("Z"), key).toBe(true);
      for (const d of entry.lines ?? []) expect(d, key).not.toContain("Z");
    }
  });

  it("stays on the figure's page, around the head and chest", () => {
    for (const [key, entry] of everything) {
      for (const d of paths(entry)) {
        for (const [x, y] of points(d)) {
          expect(x, key).toBeGreaterThanOrEqual(-20);
          expect(x, key).toBeLessThanOrEqual(260);
          expect(y, key).toBeGreaterThanOrEqual(-40);
          expect(y, key).toBeLessThanOrEqual(220);
        }
      }
    }
  });

  it("fits the avatar's frame, but for what hangs below the chin", () => {
    // FACE_VIEW_BOX is "82 -8 76 76": long hair and drapes run out below it.
    for (const [key, entry] of everything) {
      for (const d of paths(entry)) {
        for (const [x, y] of points(d)) {
          expect(x, key).toBeGreaterThanOrEqual(82);
          expect(x, key).toBeLessThanOrEqual(158);
          expect(y, key).toBeGreaterThanOrEqual(-8);
        }
      }
    }
  });

  it("leaves the eyes clear", () => {
    // The eyes sit at y 42, between x 108 and 132.
    for (const [key, entry] of everything) {
      for (const d of [...entry.front, ...(entry.lines ?? [])]) {
        const over = points(d).filter(
          ([x, y]) => x > 107 && x < 133 && y > 38 && y < 47,
        );
        expect(over, key).toEqual([]);
      }
    }
  });
});
