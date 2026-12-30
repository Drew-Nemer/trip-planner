import { describe, expect, it } from "vitest";
import {
  readTicks,
  stillOfUse,
  stillToPack,
  type Ticks,
  ticking,
  waitingIn,
  without,
  withSent,
  withTicks,
} from "./ticks";

const NOON = Date.parse("2027-01-01T12:00:00Z");
const MINUTE = 60_000;
const iso = (at: number) => new Date(at).toISOString();
const tick = (
  ticks: Ticks,
  itemId: string,
  packed: boolean,
  now = NOON,
): Ticks => ticking(ticks, { itemIds: [itemId], leg: "out", packed }, now);
const thing = (
  id: string,
  packed: boolean,
  packed_at: string | null = null,
) => ({
  id,
  packed,
  packed_at,
  home_at: null,
});

describe("ticks made on this phone", () => {
  it("shows a tick that is waiting, whatever the page says", () => {
    const [coat, hat] = withTicks(
      [thing("coat", false, iso(NOON + MINUTE)), thing("hat", true)],
      tick({}, "coat", true),
      "out",
    );
    expect(coat.packed).toBe(true);
    expect(hat.packed).toBe(true);
  });

  it("counts what is still to pack with the ticks that wait here", () => {
    const things = [thing("coat", false), thing("hat", false)];
    const left = stillToPack(things, tick({}, "coat", true), "out");
    expect(left.map(({ id }) => id)).toEqual(["hat"]);
  });

  it("keeps the ticks for the way out and the way home apart", () => {
    const ticks = tick({}, "coat", true);
    expect(withTicks([thing("coat", false)], ticks, "home")[0].packed).toBe(
      false,
    );
  });

  it("keeps only the last tick of a thing", () => {
    const ticks = tick(tick({}, "coat", true), "coat", false);
    expect(waitingIn(ticks)).toHaveLength(1);
    expect(waitingIn(ticks)[0]).toMatchObject({ packed: false, at: NOON + 1 });
  });

  it("shows a sent tick on a page saved before it, and not on a newer one", () => {
    const made = tick({}, "coat", true);
    // The app's clock is five minutes ahead of this phone.
    const sent = withSent(made, waitingIn(made), 5 * MINUTE);
    const at = NOON + 5 * MINUTE;
    const shown = (packed: boolean, packed_at: string | null) =>
      withTicks([thing("coat", packed, packed_at)], sent, "out")[0].packed;
    expect(waitingIn(sent)).toHaveLength(0);
    expect(shown(false, null)).toBe(true);
    expect(shown(false, iso(at - MINUTE))).toBe(true);
    // Someone took it out again afterwards.
    expect(shown(false, iso(at + MINUTE))).toBe(false);
  });

  it("still sends a tick that was changed while the first was on its way", () => {
    const first = tick({}, "coat", true);
    const second = tick(first, "coat", false, NOON + MINUTE);
    const after = withSent(second, waitingIn(first), 0);
    expect(waitingIn(after)).toMatchObject([{ packed: false }]);
    expect(waitingIn(without(second, waitingIn(first)))).toHaveLength(1);
    expect(waitingIn(without(first, waitingIn(first)))).toHaveLength(0);
  });

  it("forgets old ticks only once the app has them", () => {
    const waits = tick({}, "coat", true);
    const has = tick({}, "hat", true);
    const later = stillOfUse(
      { ...waits, ...withSent(has, waitingIn(has), 0) },
      NOON + 30 * 24 * 60 * MINUTE,
    );
    expect(Object.keys(later)).toEqual(["out:coat"]);
  });

  it("reads back what it kept and leaves out what makes no sense", () => {
    const ticks = tick({}, "coat", true);
    expect(readTicks(JSON.stringify(ticks))).toEqual(ticks);
    expect(readTicks("not json")).toEqual({});
    expect(readTicks("null")).toEqual({});
    expect(readTicks('{"a":null,"b":{"itemId":"b","leg":"sideways"}}')).toEqual(
      {},
    );
  });
});
