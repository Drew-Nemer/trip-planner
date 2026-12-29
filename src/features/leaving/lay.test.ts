import { describe, expect, it } from "vitest";
import { layRoom, MOST, ROOM, type Thing } from "./lay";
import { PLACE_KEYS } from "./places";
import { platesUnder } from "./plates";

const thing = (id: string, more: Partial<Thing> = {}): Thing => ({
  id,
  name: id,
  w: 50,
  h: 50,
  hangs: false,
  ...more,
});
const many = (count: number, more?: Partial<Thing>) =>
  Array.from({ length: count }, (_, at) => thing(`thing ${at}`, more));

describe("layRoom", () => {
  it("draws at most five things, all inside the room", () => {
    for (const place of PLACE_KEYS) {
      const laid = layRoom(place, [
        ...many(4, { hangs: true, h: 125 }),
        ...many(9).map((one) => ({ ...one, id: `x ${one.id}` })),
      ]);
      expect(laid.length).toBeLessThanOrEqual(MOST);
      expect(new Set(laid.map(({ id }) => id)).size).toBe(laid.length);
      for (const { x, y, w, h } of laid) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(x + w).toBeLessThanOrEqual(ROOM.w);
        expect(y + h).toBeLessThanOrEqual(ROOM.h);
      }
    }
  });

  it("puts a thing where it belongs, whatever comes first", () => {
    const alone = layRoom("bathroom", [thing("Hairbrush")])[0];
    const laid = layRoom("bathroom", [thing("Pills"), thing("Hairbrush")]);
    expect(laid.find(({ id }) => id === "Hairbrush")).toEqual(alone);
  });

  it("hangs clothes on the rail and stands shoes under them", () => {
    const [coat, boots] = layRoom("closet", [
      thing("Coat", { hangs: true, h: 125 }),
      thing("Boots"),
    ]);
    expect(coat.y).toBe(43);
    expect(boots.y).toBeGreaterThan(110);
  });

  it("keeps clothes on the rail however many there are", () => {
    const laid = layRoom("closet", many(5, { hangs: true, w: 90, h: 125 }));
    expect(laid).toHaveLength(5);
    expect(laid[0].x).toBeGreaterThanOrEqual(49);
    expect(laid[4].x + laid[4].w).toBeLessThanOrEqual(142);
  });
});

it("never lays one name over another", () => {
  for (const place of PLACE_KEYS) {
    const things = many(5).map((one, at) => ({
      ...one,
      name: ["Toothbrushes", "Lotion", "Hairbrush", "Theo’s razor", "Pills"][
        at
      ],
    }));
    const laid = layRoom(place, things);
    const plates = platesUnder(
      laid.map((box) => ({
        id: box.id,
        name: things.find(({ id }) => id === box.id)?.name ?? "",
        box,
      })),
    );
    expect(plates).toHaveLength(5);
    for (const a of plates) {
      for (const b of plates) {
        if (a === b) continue;
        const wide = ((a.name.length + b.name.length) * 3.7) / 2 + 8;
        const apart =
          Math.abs(a.x - b.x) >= wide || Math.abs(a.y - b.y) >= 11.5;
        expect(apart, `${place}: ${a.name} and ${b.name}`).toBe(true);
      }
    }
  }
});
