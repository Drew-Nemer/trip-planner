"use client";

import Link from "next/link";
import { useTransition } from "react";
import { ActionForm } from "@/components/action-form";
import { Hanger } from "@/components/icons";
import { saved } from "@/components/save-failed";
import { SheetPanel } from "@/components/sheet";
import type { PackingItem, Person } from "@/lib/database.types";
import { routes } from "@/lib/routes";
import { bringBack, deletePackingItem, updatePackingItem } from "../actions";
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
  const { spaceKey, bags, more, say } = usePacking();
  const [deleting, startTransition] = useTransition();
  return (
    <SheetPanel title="Edit item" staysOnKeys onClose={onClose}>
      <ActionForm
        action={updatePackingItem.bind(null, spaceKey, item.id)}
        submitLabel="Save"
        className="space-y-4"
        footer={
          <button
            type="button"
            className="btn btn-danger"
            disabled={deleting}
            onClick={() =>
              // Undo takes the place of asking first.
              startTransition(async () => {
                let was: Awaited<ReturnType<typeof deletePackingItem>>;
                const worked = await saved(async () => {
                  was = await deletePackingItem(spaceKey, item.id);
                });
                if (worked) {
                  say(`Deleted ${item.name}`, () => bringBack(spaceKey, was));
                }
              })
            }
          >
            {deleting ? "Deleting…" : "Delete"}
          </button>
        }
      >
        <ItemFields item={item} people={people} bags={bags} more={more} />
        {/* Inside the form: Save only stays in reach while the form comes last. */}
        {looks.length > 0 && (
          <p className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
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
      </ActionForm>
    </SheetPanel>
  );
}
