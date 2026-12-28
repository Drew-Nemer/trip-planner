import { ActionForm } from "@/components/action-form";
import { CheckToggle } from "@/components/check-toggle";
import { ConfirmButton } from "@/components/confirm-button";
import { Field } from "@/components/field";
import { Sheet } from "@/components/sheet";
import type { PackingItem, Person } from "@/lib/database.types";
import { deletePackingItem, setPacked, updatePackingItem } from "./actions";
import { PACKING_CATEGORIES, PACKING_CATEGORY_VALUES } from "./categories";
import { personName } from "./group";

export function PackingItemRow({
  item,
  people,
  bags,
  spaceKey,
  showOwner,
}: {
  item: PackingItem;
  people: Person[];
  /** Bag names already in use on this trip, offered as suggestions. */
  bags: string[];
  spaceKey: string;
  showOwner: boolean;
}) {
  const owner = personName(people, item.person_id);
  const meta = [showOwner ? (owner ?? "Shared") : null, item.bag]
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
        triggerClassName="flex min-h-11 min-w-0 flex-1 cursor-pointer items-baseline gap-2 py-2 pr-3 text-left"
        trigger={
          <>
            <span
              className={`truncate ${item.packed ? "text-muted line-through" : ""}`}
            >
              {item.name}
            </span>
            {item.quantity > 1 && (
              <span className="shrink-0 text-sm text-muted">
                ×{item.quantity}
              </span>
            )}
            {meta && (
              <span className="ml-auto shrink-0 pl-2 text-xs text-muted">
                {meta}
              </span>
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
        </ActionForm>
      </Sheet>
    </li>
  );
}
