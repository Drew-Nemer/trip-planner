import { z } from "zod";

/** How long a copy is kept. The same number stands in `take_snapshot()`. */
const KEPT_DAYS = 30;

type Row = Record<string, unknown>;
/** A household's rows, by the table they were in. */
export type Tables = Record<string, Row[]>;

/**
 * A copy of a household, as `export_space()` makes it. One that comes from a
 * file can hold anything, so nothing past this shape is taken for granted:
 * the database checks every row and decides whose it is.
 */
export const householdCopy = z.object({
  format: z.literal("tripkit-household"),
  version: z.literal(1),
  exported_at: z.string().optional(),
  space: z.record(z.string(), z.unknown()),
  tables: z.record(z.string(), z.array(z.record(z.string(), z.unknown()))),
});
export type HouseholdCopy = z.infer<typeof householdCopy>;

export type CopiedTrip = {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
};

/** A kept copy, without what is in it. */
export type KeptCopy = { id: string; taken_at: string; trips: CopiedTrip[] };

export type DeletedTrip = CopiedTrip & { copy: KeptCopy };

/** The trips that are in a copy and no longer in the household, each as last kept. */
export function deletedTrips(
  copies: KeptCopy[],
  there: { id: string }[],
): DeletedTrip[] {
  const known = new Set(there.map((trip) => trip.id));
  const deleted: DeletedTrip[] = [];
  const newestFirst = copies.toSorted((a, b) =>
    b.taken_at.localeCompare(a.taken_at),
  );
  for (const copy of newestFirst) {
    for (const trip of copy.trips) {
      if (known.has(trip.id)) continue;
      known.add(trip.id);
      deleted.push({ ...trip, copy });
    }
  }
  return deleted;
}

/** The last day a trip from this copy can come back. */
export function keptUntil(takenAt: string): Date {
  const until = new Date(takenAt);
  until.setUTCDate(until.getUTCDate() + KEPT_DAYS);
  return until;
}

/** The column a row points with, and the table it points into. */
const POINTERS = {
  trip_id: "trips",
  activity_id: "activities",
  outfit_id: "outfits",
  packing_item_id: "packing_items",
  person_id: "people",
  bag_id: "bags",
  pet_id: "pets",
  pet_item_id: "pet_items",
} as const;
type Pointer = keyof typeof POINTERS;

/** What a row hangs on inside its trip. */
const INSIDE: Pointer[] = ["activity_id", "outfit_id", "packing_item_id"];
/** What a thing can do without: whose it is, and the bag it is in. */
const OPTIONAL: Pointer[] = ["person_id", "bag_id"];
/** A row with no id of its own only joins two things, and needs them both. */
const canLack = (row: Row, by: Pointer) => "id" in row && OPTIONAL.includes(by);

/**
 * One trip out of a copy: its own rows, and whatever else it needs that the
 * household no longer has, such as a bag deleted since. `there` are the ids
 * the household has now. Null when the copy doesn't have the trip.
 *
 * Which tables there are is not listed, so a table added later comes along
 * as soon as its rows name a trip, a plan, a look or a packed thing.
 */
export function rowsOfTrip(
  from: Tables,
  tripId: string,
  there: ReadonlySet<string>,
): Tables | null {
  const trip = from.trips?.find((row) => row.id === tripId);
  if (!trip) return null;
  const taken: Tables = { trips: [trip] };
  const ids = new Set<unknown>([tripId]);
  const take = (table: string, rows: Row[]) => {
    if (rows.length === 0) return;
    taken[table] = [...(taken[table] ?? []), ...rows];
    for (const { id } of rows) if (id) ids.add(id);
  };

  for (const [table, rows] of Object.entries(from)) {
    if (table !== "trips") {
      take(
        table,
        rows.filter((row) => row.trip_id === tripId),
      );
    }
  }
  for (const [table, rows] of Object.entries(from)) {
    take(
      table,
      rows.filter(
        (row) => !("trip_id" in row) && INSIDE.some((by) => ids.has(row[by])),
      ),
    );
  }

  const gone = (id: unknown) =>
    typeof id === "string" && !there.has(id) && !ids.has(id);
  /** Brings back what a row points at, and what that points at in turn. */
  const bringAlong = (row: Row) => {
    for (const by of ["person_id", "bag_id", "pet_id"] as const) {
      if (!gone(row[by])) continue;
      const lost = from[POINTERS[by]]?.find(({ id }) => id === row[by]);
      if (!lost) continue;
      take(POINTERS[by], [lost]);
      bringAlong(lost);
      if (by === "pet_id") {
        take(
          "pet_items",
          from.pet_items?.filter((item) => item.pet_id === lost.id) ?? [],
        );
      }
    }
  };
  for (const row of Object.values(taken).flat()) bringAlong(row);

  // Whatever still points at nothing would be refused, and the trip with it.
  return Object.fromEntries(
    Object.entries(taken).map(([table, rows]) => [
      table,
      rows
        .filter((row) =>
          (Object.keys(POINTERS) as Pointer[]).every(
            (by) => canLack(row, by) || !gone(row[by]),
          ),
        )
        .map((row) => {
          const lost = OPTIONAL.filter((by) => gone(row[by]));
          return lost.length === 0
            ? row
            : { ...row, ...Object.fromEntries(lost.map((by) => [by, null])) };
        }),
    ]),
  );
}

const UUID = /[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/g;

/**
 * The same rows under new ids, wherever an id is mentioned, so they can stand
 * beside the ones they were copied from. Ids of rows that are not among them,
 * such as a person who is still there, stay as they are.
 */
export function withNewIds(
  tables: Tables,
  newId: () => string = () => crypto.randomUUID(),
): Tables {
  const renamed = new Map<string, string>();
  for (const { id } of Object.values(tables).flat()) {
    if (typeof id === "string") renamed.set(id, newId());
  }
  return JSON.parse(
    JSON.stringify(tables).replace(UUID, (id) => renamed.get(id) ?? id),
  );
}

/** Every id in use in a household. */
export function idsIn(tables: Tables): Set<string> {
  return new Set(
    Object.values(tables)
      .flat()
      .map(({ id }) => id)
      .filter((id) => typeof id === "string"),
  );
}
