import { ActionForm } from "@/components/action-form";
import { ConfirmButton } from "@/components/confirm-button";
import { Rail, RailItem } from "@/components/kit/rail";
import { Sheet } from "@/components/sheet";
import { StandingTile, TILE_BUTTON } from "@/components/standing-tile";
import { deleteBag, saveBag, updateBag } from "@/features/packing/actions";
import { BagFields } from "@/features/packing/bag-sheet";
import { bagOwner, sortBags } from "@/features/packing/bags";
import { listHouseholdBags } from "@/features/packing/queries";
import { BagPicture } from "@/features/pictures/bag-picture";
import type { Person } from "@/lib/database.types";

type Props = { spaceKey: string; people: Person[] };

/** A new bag, saved to the household for any trip. */
export function NewBagForm({ spaceKey, people }: Props) {
  return (
    <ActionForm
      action={saveBag.bind(null, spaceKey)}
      submitLabel="Add bag"
      className="space-y-4"
    >
      <BagFields people={people} />
    </ActionForm>
  );
}

/**
 * The household's bags, made and kept here. Packing only picks which of them
 * come on a trip, so a bag's name, color and pockets are set once.
 */
export async function BagsSection({ spaceKey, people }: Props) {
  const bags = await listHouseholdBags(spaceKey);

  return (
    <section id="bags" className="scroll-mt-24 pt-4 pb-3">
      <h2 className="text-[15px] font-bold">Bags</h2>
      <Rail label="Bags" className="mt-1">
        {bags.length === 0 && (
          <RailItem>
            <Sheet
              title="Add a bag"
              triggerClassName={TILE_BUTTON}
              trigger={
                <StandingTile
                  faded
                  picture={
                    <BagPicture bag={{ kind: "suitcase", color: null }} />
                  }
                  name="Add a bag"
                />
              }
            >
              <NewBagForm spaceKey={spaceKey} people={people} />
            </Sheet>
          </RailItem>
        )}
        {sortBags(bags, people).map((bag) => (
          <RailItem key={bag.id}>
            <Sheet
              title="Edit bag"
              triggerClassName={TILE_BUTTON}
              trigger={
                <StandingTile
                  picture={<BagPicture bag={bag} />}
                  name={bag.name}
                  detail={bagOwner(bag, people)}
                />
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
          </RailItem>
        ))}
      </Rail>
    </section>
  );
}
