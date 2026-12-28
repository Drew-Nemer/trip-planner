import { ActionForm } from "@/components/action-form";
import { CheckToggle } from "@/components/check-toggle";
import { ConfirmButton } from "@/components/confirm-button";
import { Field } from "@/components/field";
import { Sheet } from "@/components/sheet";
import { SLOT_VALUES, SLOTS, slotFor } from "@/features/outfits/garments";
import { PersonTag } from "@/features/spaces/person-tag";
import type { PackingItem, Person } from "@/lib/database.types";
import { deletePackingItem, setPacked, updatePackingItem } from "./actions";
import { PACKING_CATEGORIES, PACKING_CATEGORY_VALUES } from "./categories";

export function PackingItemRow({
  item,
  people,
  bags,
  outfits,
  spaceKey,
  showOwner,
}: {
  item: PackingItem;
  people: Person[];
  /** Bag names already in use on this trip, offered as suggestions. */
  bags: string[];
  /** Names of the outfits this item is part of. */
  outfits: string[];
  spaceKey: string;
  showOwner: boolean;
}) {
  const details = [item.size && `Size ${item.size}`, ...outfits, item.bag]
    .filter(Boolean)
    .join(" · ");

  return (
    <li className="flex items-center">
      <CheckToggle
        checked={item.packed}
        onChange={setPacked.bind(null, spaceKey, item.id)}
        label={`${item.name} packed`}
      />
      <Sheet
        title="Edit item"
        triggerClassName="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2 py-2 pr-3 text-left"
        trigger={
          <>
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline gap-2">
                <span
                  className={`truncate ${item.packed ? "text-muted-foreground line-through" : ""}`}
                >
                  {item.name}
                </span>
                {item.quantity > 1 && (
                  <span className="shrink-0 text-sm text-muted-foreground">
                    ×{item.quantity}
                  </span>
                )}
              </span>
              {details && (
                <span className="block truncate text-xs text-muted-foreground">
                  {details}
                </span>
              )}
            </span>
            {showOwner && (
              <PersonTag
                people={people}
                personId={item.person_id}
                unowned="Shared"
              />
            )}
          </>
        }
      >
        <ActionForm
          action={updatePackingItem.bind(null, spaceKey, item.id)}
          submitLabel="Save"
          className="space-y-4"
          footer={
            <ConfirmButton
              action={deletePackingItem.bind(null, spaceKey, item.id)}
              confirmLabel="Tap again to delete"
            >
              Delete
            </ConfirmButton>
          }
        >
          <div className="grid grid-cols-[1fr_5rem] gap-3">
            <Field label="Item">
              <input
                name="name"
                className="input"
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
            <Field label="Category">
              <select
                name="category"
                className="input"
                defaultValue={item.category}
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
          <div className="grid grid-cols-[1fr_6rem] gap-3">
            <Field label="Bag" hint="optional">
              <input
                name="bag"
                className="input"
                maxLength={40}
                list="bag-names"
                defaultValue={item.bag ?? ""}
                placeholder="Carry-on, backpack…"
              />
              <datalist id="bag-names">
                {bags.map((bag) => (
                  <option key={bag} value={bag} />
                ))}
              </datalist>
            </Field>
            <Field label="Size" hint="optional">
              <input
                name="size"
                className="input"
                maxLength={20}
                defaultValue={item.size ?? ""}
                placeholder="M, 8, 32"
              />
            </Field>
          </div>
          {slotFor(item) !== "extra" && (
            <Field label="Worn as" hint="for outfits">
              <select
                name="slot"
                className="input"
                defaultValue={item.slot ?? ""}
              >
                <option value="">Work it out from the name</option>
                {SLOT_VALUES.map((slot) => (
                  <option key={slot} value={slot}>
                    {SLOTS[slot]}
                  </option>
                ))}
              </select>
            </Field>
          )}
        </ActionForm>
      </Sheet>
    </li>
  );
}
