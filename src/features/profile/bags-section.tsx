import { Rail, RailItem } from "@/components/kit/rail";
import { Sheet } from "@/components/sheet";
import { StandingTile, TILE_BUTTON } from "@/components/standing-tile";
import { BagChoices } from "@/features/packing/add-bag";
import { bagOwner, sortBags } from "@/features/packing/bags";
import { ChangeBag } from "@/features/packing/change-bag";
import { listHouseholdBags } from "@/features/packing/queries";
import { BagPicture } from "@/features/pictures/bag-picture";
import type { Person } from "@/lib/database.types";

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
  const bags = await listHouseholdBags(spaceKey);

  return (
    <section id="bags" className="scroll-mt-24 pt-4 pb-3">
      <h2 className="text-[15px] font-bold">Bags</h2>
      <Rail label="Bags" className="mt-1">
        {bags.length === 0 && (
          <RailItem>
            <Sheet
              title="Add a bag"
              below="Tap the kind it is"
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
              <BagChoices spaceKey={spaceKey} />
            </Sheet>
          </RailItem>
        )}
        {sortBags(bags, people).map((bag) => (
          <RailItem key={bag.id}>
            <ChangeBag
              spaceKey={spaceKey}
              bag={bag}
              people={people}
              className={TILE_BUTTON}
            >
              <StandingTile
                picture={<BagPicture bag={bag} />}
                name={bag.name}
                detail={bagOwner(bag, people)}
              />
            </ChangeBag>
          </RailItem>
        ))}
      </Rail>
    </section>
  );
}
