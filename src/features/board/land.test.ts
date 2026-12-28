import { describe, expect, it } from "vitest";
import { layOut, pointAt, rowsOf, smooth, WIDE } from "./land";

const trip = (...counts: number[]) =>
  counts.map((count, index) => ({
    day: `2027-01-0${index + 1}`,
    stops: Array.from({ length: count }, (_, stop) => `${index}-${stop}`),
  }));

const SCREENS = [320, 360, 390, 430, WIDE - 1, WIDE, 820, 1280, 1920];
const TRIPS = { short: trip(3, 4, 3), uneven: trip(1, 9, 1, 2), one: trip(1) };

describe("rowsOf", () => {
  it("fills rows as evenly as they come", () => {
    const sizes = (count: number, most: number) =>
      rowsOf(Array(count).fill(0), most).map((row) => row.length);
    expect(sizes(7, 3)).toEqual([3, 2, 2]);
    expect(sizes(4, 3)).toEqual([2, 2]);
    expect(sizes(0, 3)).toEqual([]);
  });
});

describe("layOut", () => {
  for (const [name, days] of Object.entries(TRIPS)) {
    for (const width of SCREENS) {
      describe(`a ${name} trip, ${width} wide`, () => {
        const board = layOut(days, width);
        const { cardWidth, cardHeight, figure } = board.sizes;
        const cards = board.days.flatMap((day) => day.cards);

        it("gives every stop a card on the screen", () => {
          expect(cards.map((card) => card.id)).toEqual(
            days.flatMap((day) => day.stops),
          );
          for (const card of cards) {
            expect(card.x - cardWidth / 2).toBeGreaterThanOrEqual(0);
            expect(card.x + cardWidth / 2).toBeLessThanOrEqual(width);
            expect(card.y + cardHeight / 2).toBeLessThan(board.height);
          }
        });

        it("lays no card over another", () => {
          for (const [index, card] of cards.entries()) {
            for (const other of cards.slice(index + 1)) {
              const apart =
                Math.abs(card.x - other.x) >= cardWidth ||
                Math.abs(card.y - other.y) >= cardHeight;
              expect(apart, `${card.id} and ${other.id}`).toBe(true);
            }
          }
        });

        it("has her pass the stops in order, on the screen", () => {
          const along = cards.map((card) => card.stand.at);
          expect(along).toEqual([...along].sort((a, b) => a - b));
          for (const { stand } of cards) {
            expect(stand.x - figure * 0.12).toBeGreaterThanOrEqual(0);
            expect(stand.x + figure * 0.12).toBeLessThanOrEqual(width);
          }
        });

        it("keeps the days' names on the screen and off the cards", () => {
          for (const { heading } of board.days) {
            expect(heading.x).toBeGreaterThanOrEqual(0);
            expect(heading.x + heading.width).toBeLessThanOrEqual(width);
            for (const card of cards) {
              const below = card.y - cardHeight / 2 >= heading.y + 36;
              const above = card.y + cardHeight / 2 <= heading.y;
              expect(below || above).toBe(true);
            }
          }
        });
      });
    }
  }

  it("draws the same board for the same trip", () => {
    expect(layOut(TRIPS.short, 390)).toEqual(layOut(TRIPS.short, 390));
  });
});

describe("smooth", () => {
  it("goes through its points and does not swing back past them", () => {
    const line = smooth([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 130, y: 20 },
      { x: 1100, y: 20 },
    ]);
    expect(line[0]).toMatchObject({ x: 0, y: 0, at: 0 });
    for (const [index, point] of line.entries()) {
      if (index > 0) expect(point.x).toBeGreaterThan(line[index - 1].x);
    }
  });
});

describe("pointAt", () => {
  it("finds the place on the path, and stops at its end", () => {
    const line = smooth([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ]);
    expect(pointAt(line, 50).x).toBeCloseTo(50, -1);
    expect(pointAt(line, 900).x).toBe(100);
  });
});
