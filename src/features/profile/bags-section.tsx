import { ChevronRight, Luggage, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { ActionForm } from "@/components/action-form";
import { ConfirmButton } from "@/components/confirm-button";
import { Empty } from "@/components/empty";
import { Sheet } from "@/components/sheet";
import { deleteBag, saveBag, updateBag } from "@/features/packing/actions";
import { BagFields, BagIcon } from "@/features/packing/bag-sheet";
import { bagKind, bagOwner, sortBags } from "@/features/packing/bags";
import { listHouseholdBags } from "@/features/packing/queries";
import type { Person } from "@/lib/database.types";

function AddBag({
  spaceKey,
  people,
  triggerClassName,
  children,
}: {
  spaceKey: string;
  people: Person[];
  triggerClassName: string;
  children: ReactNode;
}) {
  return (
    <Sheet
      title="Add a bag"
      triggerClassName={triggerClassName}
      trigger={children}
    >
      <ActionForm
        action={saveBag.bind(null, spaceKey)}
        submitLabel="Add bag"
        className="space-y-4"
      >
        <BagFields people={people} />
      </ActionForm>
    </Sheet>
  );
}

/**
 * The household's bags, made and kept here. Packing only picks which of them
 * come on a trip, so a bag's name, color and pockets are set once.
 */
export async function BagsSection({
  spaceKey,
  people,
}: {
  spaceKey: string;
  people: Person[];
}) {
  const saved = await listHouseholdBags(spaceKey);
  const trips = new Map(saved.map((bag) => [bag.id, bag.trips]));

  return (
    <section id="bags" className="mt-10 scroll-mt-6">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h2 className="font-display text-2xl">Bags</h2>
        {saved.length > 0 && (
          <AddBag
            spaceKey={spaceKey}
            people={people}
            triggerClassName="tool -mr-2.5"
          >
            <Plus className="size-4" aria-hidden /> Add a bag
          </AddBag>
        )}
      </div>
      {saved.length === 0 ? (
        <Empty
          icon={Luggage}
          title="No bags yet"
          action={
            <AddBag
              spaceKey={spaceKey}
              people={people}
              triggerClassName="btn btn-quiet"
            >
              <Plus className="size-4" aria-hidden /> Add a bag
            </AddBag>
          }
        >
          Save a bag once and bring it on any trip.
        </Empty>
      ) : (
        <ul className="mt-1 divide-y divide-border">
          {sortBags(saved, people).map((bag) => {
            const count = trips.get(bag.id) ?? 0;
            const facts = [
              bagOwner(bag, people) ?? "Shared",
              bagKind(bag).label,
              count > 0 && `on ${count} ${count === 1 ? "trip" : "trips"}`,
            ].filter(Boolean);
            return (
              <li key={bag.id}>
                <Sheet
                  title="Edit bag"
                  triggerClassName="press flex min-h-14 w-full cursor-pointer items-center gap-3 py-2.5 text-left"
                  trigger={
                    <>
                      <BagIcon bag={bag} className="size-6" />
                      <span className="min-w-0 flex-1">
                        <span className="as-typed block truncate font-semibold">
                          {bag.name}
                        </span>
                        <span className="as-typed block truncate text-[15px] text-muted-foreground">
                          {facts.join(" · ")}
                        </span>
                      </span>
                      <ChevronRight
                        className="size-4 shrink-0 text-muted-foreground"
                        aria-hidden
                      />
                    </>
                  }
                >
                  <ActionForm
                    action={updateBag.bind(null, spaceKey, bag.id)}
                    submitLabel="Save"
                    className="space-y-4"
                    footer={
                      <ConfirmButton
                        action={deleteBag.bind(null, spaceKey, bag.id)}
                        confirmLabel="Delete, and keep what’s in it"
                        pendingLabel="Deleting…"
                      >
                        Delete
                      </ConfirmButton>
                    }
                  >
                    <BagFields bag={bag} people={people} />
                  </ActionForm>
                </Sheet>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
