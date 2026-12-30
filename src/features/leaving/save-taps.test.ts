import { beforeEach, expect, it, vi } from "vitest";
import { saveTaps } from "./save-taps";

vi.mock("server-only", () => ({}));

const trip = vi.hoisted(() => ({
  id: "00000000-0000-4000-8000-000000000002",
  space_id: "space",
  repacking_since: null as string | null,
}));

/** The one trip, which is changed only where every filter lets it. */
vi.mock("@/lib/db", () => ({
  unwrap: ({ data }: { data: unknown }) => data,
  db: () => ({
    from: () => ({
      select: () => ({ eq: async () => ({ data: [trip] }) }),
      update: (values: Partial<typeof trip>) => {
        let isMine = true;
        const query = {
          eq: () => query,
          or: (filter: string) => {
            const time =
              /^repacking_since\.is\.null,repacking_since\.lte\."(.+)"$/.exec(
                filter,
              )?.[1];
            const since = trip.repacking_since;
            isMine = since === null || (time !== undefined && since <= time);
            return query;
          },
          // biome-ignore lint/suspicious/noThenProperty: a query is awaited.
          then: (done: (answer: { data: null }) => unknown) => {
            if (isMine) Object.assign(trip, values);
            return Promise.resolve({ data: null }).then(done);
          },
        };
        return query;
      },
    }),
  }),
}));

const nine = Date.parse("2027-01-03T09:00:00Z");
const ten = Date.parse("2027-01-03T10:00:00Z");
const say = (packingHome: boolean, at: number, sentAt = at) =>
  saveTaps(
    "key",
    {
      sentAt,
      kept: [
        {
          value: {
            tripId: trip.id,
            day: "2027-01-03",
            kind: "home",
            packingHome,
          },
          at,
        },
      ],
    },
    sentAt,
  );

beforeEach(() => {
  trip.repacking_since = null;
});

it("lets the newest tap say whether they are packing to go home", async () => {
  await say(true, ten);
  const since = trip.repacking_since;
  expect(since).not.toBeNull();
  // From a phone that had no signal until now.
  await say(false, nine, ten + 60_000);
  expect(trip.repacking_since).toBe(since);
  await say(false, ten + 120_000);
  expect(trip.repacking_since).toBeNull();
});
