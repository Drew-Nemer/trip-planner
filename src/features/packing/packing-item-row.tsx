import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { CheckToggle } from "@/components/check-toggle";
import { ConfirmButton } from "@/components/confirm-button";
import { Field } from "@/components/field";
import { Hanger, iconFor } from "@/components/icons";
import { Sheet } from "@/components/sheet";
import { SLOT_VALUES, SLOTS, slotFor } from "@/features/outfits/garments";
import { PersonTag } from "@/features/spaces/person-tag";
import type { PackingItem, Person } from "@/lib/database.types";
import { routes } from "@/lib/routes";
import { deletePackingItem, setPacked, updatePackingItem } from "./actions";
import { PACKING_CATEGORIES, PACKING_CATEGORY_VALUES } from "./categories";
import { Selectable } from "./selection";

export function PackingItemRow({
  item,
  people,
  bags,
  pockets,
  outfits,
  spaceKey,
  showOwner,
  showPlace = true,
}: {
  item: PackingItem;
  people: Person[];
  /** Bag names already in use on this trip, offered as suggestions. */
  bags: string[];
  /** Pocket names already in use, offered as suggestions. */
  pockets: string[];
  /** The outfits this item is part of. */
  outfits: { id: string; name: string }[];
  spaceKey: string;
  showOwner: boolean;
  /** Off where the row already sits under its bag and pocket. */
  showPlace?: boolean;
}) {
  const place =
    showPlace && item.bag
      ? `${item.bag}${item.pocket ? ` › ${item.pocket}` : ""}`
      : null;
  const details = [
    item.size && `Size ${item.size}`,
    ...outfits.map((outfit) => outfit.name),
    place,
  ]
    .filter(Boolean)
    .join(" · ");

  // A picture of the thing itself where there is one, else of its group.
  const Icon = iconFor(item.name, PACKING_CATEGORIES[item.category].icon);

  return (
    <Selectable
      id={item.id}
      name={item.quantity > 1 ? `${item.name} ×${item.quantity}` : item.name}
      detail={details}
    >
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
              <Icon
                className={`size-[18px] shrink-0 ${item.packed ? "text-muted-foreground/50" : "text-muted-foreground"}`}
                aria-hidden
              />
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
            <div className="grid grid-cols-2 gap-3">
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
              <Field label="Pocket" hint="optional">
                <input
                  name="pocket"
                  className="input"
                  maxLength={40}
                  list="pocket-names"
                  defaultValue={item.pocket ?? ""}
                  placeholder="Front pocket, lid…"
                />
                <datalist id="pocket-names">
                  {pockets.map((pocket) => (
                    <option key={pocket} value={pocket} />
                  ))}
                </datalist>
              </Field>
            </div>
            <Field label="Size" hint="optional">
              <input
                name="size"
                className="input"
                maxLength={20}
                defaultValue={item.size ?? ""}
                placeholder="M, 8, 32"
              />
            </Field>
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
          {outfits.length > 0 && (
            <p className="mt-5 flex flex-wrap items-center gap-2 border-t border-border pt-4">
              <span className="text-sm text-muted-foreground">Worn in</span>
              {outfits.map((outfit) => (
                <Link
                  key={outfit.id}
                  href={routes.outfit(spaceKey, item.trip_id, outfit.id)}
                  className="plan-link"
                >
                  <Hanger className="size-4 shrink-0" aria-hidden />
                  {outfit.name}
                </Link>
              ))}
            </p>
          )}
        </Sheet>
      </li>
    </Selectable>
  );
}
