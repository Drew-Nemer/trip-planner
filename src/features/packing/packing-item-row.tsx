import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { CheckToggle } from "@/components/check-toggle";
import { ConfirmButton } from "@/components/confirm-button";
import { Hanger, iconFor } from "@/components/icons";
import { Sheet } from "@/components/sheet";
import { PersonTag } from "@/features/spaces/person-tag";
import type { Bag, PackingItem, Person } from "@/lib/database.types";
import { routes } from "@/lib/routes";
import { deletePackingItem, setPacked, updatePackingItem } from "./actions";
import { PACKING_CATEGORIES } from "./categories";
import { asksFor, detailTags } from "./details";
import { OUT } from "./drop";
import { ItemFields } from "./item-fields";
import { Selectable } from "./selection";
import { SwipeToPack } from "./swipe-to-pack";

const ROW =
  "flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2 py-2 pr-3 text-left";
/**
 * Off the list and in the hand, where the copy is a div, it is a card. It
 * rides above the finger, so the bag underneath stays in view.
 */
const IN_HAND =
  "[div&]:-mt-12 [div&]:max-w-60 [div&]:rounded-2xl [div&]:bg-card [div&]:px-3";

export function PackingItemRow({
  item,
  people,
  bags,
  more,
  outfits,
  spaceKey,
  showOwner,
  showPlace = true,
}: {
  item: PackingItem;
  people: Person[];
  /** The bags coming on this trip. */
  bags: Bag[];
  /** Saved bags that are not coming yet. */
  more: Bag[];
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
    item.size && asksFor(item.category, "size") && `Size ${item.size}`,
    ...detailTags(item),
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
      <SwipeToPack packed={item.packed}>
        <CheckToggle
          checked={item.packed}
          onChange={setPacked.bind(null, spaceKey, item.id)}
          label={`${item.name} packed`}
        />
        <Sheet
          title="Edit item"
          piece={{ id: item.id, type: item.bag_id ?? OUT }}
          triggerClassName={`${ROW} ${IN_HAND}`}
          trigger={
            <>
              <Icon
                className={`size-[18px] shrink-0 ${item.packed ? "text-muted-foreground/50" : "text-muted-foreground"}`}
                aria-hidden
              />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline gap-2">
                  <span
                    className={`line-clamp-2 min-w-0 break-words ${item.packed ? "text-muted-foreground line-through" : ""}`}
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
                // A shared thing carries no tag: only a name says something.
                <PersonTag people={people} personId={item.person_id} />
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
            <ItemFields item={item} people={people} bags={bags} more={more} />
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
      </SwipeToPack>
    </Selectable>
  );
}
