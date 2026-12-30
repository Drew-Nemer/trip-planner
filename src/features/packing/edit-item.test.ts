import { beforeEach, describe, expect, it, vi } from "vitest";
import { CHANGED_FIELDS, differing } from "@/lib/changed-fields";
import type { PackingItem } from "@/lib/database.types";
import { updatePackingItem } from "./actions";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/refresh", () => ({ refresh: () => {} }));

const DUFFEL = "00000000-0000-4000-8000-0000000000d1";
const PURSE = "00000000-0000-4000-8000-0000000000d2";
const JACKET = {
  id: "00000000-0000-4000-8000-000000000001",
  trip_id: "00000000-0000-4000-8000-000000000002",
  space_id: "space",
  name: "Ski jacket",
  quantity: 1,
  category: "clothing",
  person_id: null,
  size: null,
  slot: null,
  details: {},
  packed: false,
  packed_at: null,
  bag_id: null,
  bag: null,
  pocket: null,
} as unknown as PackingItem;

/** The one row there is, as the database has it. */
const saved = vi.hoisted(() => ({ row: {} as Record<string, unknown> }));
vi.mock("@/lib/db", () => ({
  unwrap: ({ data }: { data: unknown }) => data,
  db: () => ({
    from: () => ({
      select: () => ({ eq: async () => ({ data: [saved.row] }) }),
      update: (values: object) => ({
        eq: async () => {
          Object.assign(saved.row, values);
          return { data: null };
        },
      }),
    }),
  }),
}));

/** The panel's fields for a thing, as `ItemFields` fills them. */
function fieldsOf(item: PackingItem): FormData {
  const form = new FormData();
  form.set("name", item.name);
  form.set("quantity", String(item.quantity));
  form.set("category", item.category);
  form.set("person_id", item.person_id ?? "");
  form.set("bag_id", item.bag_id ?? "");
  if (item.bag_id) form.set("pocket", item.pocket ?? "");
  form.set("size", item.size ?? "");
  form.set("slot", item.slot ?? "");
  return form;
}

/** Save, after the panel opened on `item` and `change` was typed in it. */
async function save(item: PackingItem, change: Record<string, string> = {}) {
  const opened = fieldsOf(item);
  const sent = fieldsOf(item);
  for (const [name, value] of Object.entries(change)) sent.set(name, value);
  sent.set(CHANGED_FIELDS, differing(opened, sent).join(" "));
  expect(await updatePackingItem("key", item.id, sent)).toEqual({ ok: true });
}

const inDuffel = {
  packed: true,
  packed_at: "2026-12-30T22:00:00Z",
  bag_id: DUFFEL,
  bag: "Duffel",
  pocket: "Lid",
};

describe("Save in Edit item", () => {
  beforeEach(() => {
    saved.row = { ...JACKET };
  });

  it("changes nothing when nothing was changed", async () => {
    saved.row = { ...JACKET, ...inDuffel };
    await save({ ...JACKET, ...inDuffel });
    expect(saved.row).toEqual({ ...JACKET, ...inDuffel });
  });

  it("keeps a tick and a bag that the panel didn't know of yet", async () => {
    // Packed the moment before, or on the other phone while it was open.
    Object.assign(saved.row, inDuffel);
    await save(JACKET);
    expect(saved.row).toEqual({ ...JACKET, ...inDuffel });
  });

  it("writes a new name and leaves the tick, the bag and the pocket", async () => {
    Object.assign(saved.row, inDuffel);
    await save(JACKET, { name: "Red ski jacket" });
    expect(saved.row).toEqual({
      ...JACKET,
      ...inDuffel,
      name: "Red ski jacket",
    });
  });

  it("keeps the bag it was moved to meanwhile", async () => {
    Object.assign(saved.row, inDuffel, { bag_id: PURSE, bag: "Purse" });
    await save({ ...JACKET, ...inDuffel }, { quantity: "2" });
    expect(saved.row).toMatchObject({
      quantity: 2,
      packed: true,
      bag_id: PURSE,
      bag: "Purse",
      pocket: "Lid",
    });
  });
});
