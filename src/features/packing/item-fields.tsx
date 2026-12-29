"use client";

import { useState } from "react";
import { Field } from "@/components/field";
import { SLOT_VALUES, SLOTS, slotFor } from "@/features/outfits/garments";
import type { Bag, PackingItem, Person } from "@/lib/database.types";
import { bagOwner } from "./bags";
import { PACKING_CATEGORIES, PACKING_CATEGORY_VALUES } from "./categories";
import { asksFor, detailsOf, WHEN, WHEN_VALUES } from "./details";

/** What the bag and pocket pickers send for "a new one, named beside". */
const NEW = "__new__";

function Tick({
  name,
  on,
  children,
}: {
  name: string;
  on: boolean;
  children: string;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3">
      <input
        type="checkbox"
        name={name}
        defaultChecked={on}
        className="size-5 shrink-0 accent-[var(--brand)]"
      />
      {children}
    </label>
  );
}

/**
 * The fields of the edit panel. Only what fits is asked: the pocket once a
 * bag is chosen, a size for clothes and shoes, when it is taken for health
 * things. Changing the kind changes the questions straight away.
 */
export function ItemFields({
  item,
  people,
  bags,
  more,
}: {
  item: PackingItem;
  people: Person[];
  /** The bags coming on this trip. */
  bags: Bag[];
  /** Saved bags that are not coming yet; picking one brings it. */
  more: Bag[];
}) {
  const [category, setCategory] = useState(item.category);
  const [bagId, setBagId] = useState(item.bag_id ?? "");
  const [pocket, setPocket] = useState(item.pocket ?? "");
  const details = detailsOf(item);
  const bag = [...bags, ...more].find((known) => known.id === bagId);
  const pockets = bag
    ? [
        ...bag.pockets,
        // A pocket typed before the bag listed its own is still offered.
        ...(item.bag_id === bag.id &&
        item.pocket &&
        !bag.pockets.includes(item.pocket)
          ? [item.pocket]
          : []),
      ]
    : [];
  const named = (known: Bag) => {
    const owner = bagOwner(known, people);
    return owner ? `${known.name} · ${owner}` : known.name;
  };

  return (
    <>
      <div className="grid grid-cols-[1fr_5rem] gap-3">
        <Field label="Item">
          <input
            name="name"
            className="input as-typed"
            required
            maxLength={120}
            defaultValue={item.name}
          />
        </Field>
        <Field label="How many">
          <input
            type="number"
            name="quantity"
            className="input"
            min={1}
            max={99}
            inputMode="numeric"
            defaultValue={item.quantity}
          />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Kind">
          <select
            name="category"
            className="input"
            value={category}
            onChange={(event) =>
              setCategory(event.target.value as PackingItem["category"])
            }
          >
            {PACKING_CATEGORY_VALUES.map((value) => (
              <option key={value} value={value}>
                {PACKING_CATEGORIES[value].label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Whose">
          <select
            name="person_id"
            className="input"
            defaultValue={item.person_id ?? ""}
          >
            <option value="">Shared</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className={`grid gap-3 ${bagId ? "grid-cols-2" : "grid-cols-1"}`}>
        <Field label="Bag">
          <select
            name="bag_id"
            className="input"
            value={bagId}
            onChange={(event) => {
              setBagId(event.target.value);
              setPocket("");
            }}
          >
            <option value="">Not in a bag yet</option>
            {bags.map((known) => (
              <option key={known.id} value={known.id}>
                {named(known)}
              </option>
            ))}
            {more.length > 0 && (
              <optgroup label="Saved, not on this trip yet">
                {more.map((known) => (
                  <option key={known.id} value={known.id}>
                    {named(known)}
                  </option>
                ))}
              </optgroup>
            )}
            <option value={NEW}>New bag…</option>
          </select>
        </Field>
        {bagId && (
          <Field label="Pocket" hint="optional">
            <select
              name="pocket"
              className="input"
              value={pocket}
              onChange={(event) => setPocket(event.target.value)}
            >
              <option value="">No pocket</option>
              {pockets.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
              <option value={NEW}>New pocket…</option>
            </select>
          </Field>
        )}
      </div>
      {(bagId === NEW || pocket === NEW) && (
        <div className="grid grid-cols-2 gap-3">
          {bagId === NEW ? (
            <Field label="Name the bag">
              <input
                // biome-ignore lint/a11y/noAutofocus: the field appears because "New bag" was just chosen
                autoFocus
                name="bag_name"
                className="input as-typed"
                maxLength={40}
                placeholder="Carry-on, backpack…"
              />
            </Field>
          ) : (
            <span />
          )}
          {pocket === NEW && (
            <Field label="Name the pocket">
              <input
                // biome-ignore lint/a11y/noAutofocus: the field appears because "New pocket" was just chosen
                autoFocus={bagId !== NEW}
                name="pocket_name"
                className="input as-typed"
                maxLength={40}
                placeholder="Front pocket, lid…"
              />
            </Field>
          )}
        </div>
      )}
      {(asksFor(category, "size") || asksFor(category, "worn")) && (
        <div className="grid grid-cols-2 gap-3">
          {asksFor(category, "size") && (
            <Field label="Size" hint="optional">
              <input
                name="size"
                className="input as-typed"
                maxLength={20}
                defaultValue={item.size ?? ""}
                placeholder="M, 8, 32"
              />
            </Field>
          )}
          {asksFor(category, "worn") &&
            slotFor({ ...item, category }) !== "extra" && (
              <Field label="Worn as" hint="for outfits">
                <select
                  name="slot"
                  className="input"
                  defaultValue={item.slot ?? ""}
                >
                  <option value="">From its name</option>
                  {SLOT_VALUES.map((slot) => (
                    <option key={slot} value={slot}>
                      {SLOTS[slot]}
                    </option>
                  ))}
                </select>
              </Field>
            )}
        </div>
      )}
      {item.home_only && (
        <Field label="Gift for" hint="optional">
          <input
            name="gift_for"
            className="input as-typed"
            maxLength={40}
            defaultValue={details.for ?? ""}
            placeholder="Mom"
          />
        </Field>
      )}
      {asksFor(category, "when") && (
        <Field label="Taken" hint="optional">
          <select
            name="when"
            className="input"
            defaultValue={details.when ?? ""}
          >
            <option value="">Not said</option>
            {WHEN_VALUES.map((value) => (
              <option key={value} value={value}>
                {WHEN[value]}
              </option>
            ))}
          </select>
        </Field>
      )}
      <div>
        {asksFor(category, "keep_close") && (
          <Tick name="keep_close" on={details.keep_close === true}>
            Keep with me on the way
          </Tick>
        )}
        {asksFor(category, "charge") && (
          <Tick name="charge" on={details.charge === true}>
            Charge the night before
          </Tick>
        )}
        <Tick name="last" on={details.last === true}>
          Goes in last, the morning we leave
        </Tick>
      </div>
    </>
  );
}
