"use client";

import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { ConfirmButton } from "@/components/confirm-button";
import { Hanger } from "@/components/icons";
import { SheetPanel } from "@/components/sheet";
import type { PackingItem, Person } from "@/lib/database.types";
import { routes } from "@/lib/routes";
import { deletePackingItem, updatePackingItem } from "../actions";
import { ItemFields } from "../item-fields";
import { usePacking } from "../selection";

/** The panel that changes one thing, whichever way of looking opened it. */
export function EditItem({
  item,
  people,
  looks,
  onClose,
}: {
  item: PackingItem;
  people: Person[];
  /** The looks it is part of. */
  looks: { id: string; name: string }[];
  onClose: () => void;
}) {
  const { spaceKey, bags, more } = usePacking();
  return (
    <SheetPanel title="Edit item" onClose={onClose}>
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
      {looks.length > 0 && (
        <p className="mt-5 flex flex-wrap items-center gap-2 border-t border-border pt-4">
          <span className="text-sm text-muted-foreground">Worn in</span>
          {looks.map((look) => (
            <Link
              key={look.id}
              href={routes.outfit(spaceKey, item.trip_id, look.id)}
              className="plan-link"
            >
              <Hanger className="size-4 shrink-0" aria-hidden />
              {look.name}
            </Link>
          ))}
        </p>
      )}
    </SheetPanel>
  );
}
