import { Rail, RailItem } from "@/components/kit/rail";
import { Sheet } from "@/components/sheet";
import { StandingTile, TILE_BUTTON } from "@/components/standing-tile";
import { BagChoices } from "@/features/packing/add-bag";
import { bagOwner, isOrganizer, sortBags } from "@/features/packing/bags";
import { ProfileBag } from "@/features/packing/change-bag";
import { listHouseholdBags } from "@/features/packing/queries";
import { BagPicture } from "@/features/pictures/bag-picture";
import type { Bag, Person } from "@/lib/database.types";

/**
 * The household's bags, made and kept here, with the small ones to sort with
 * in a row of their own. Packing only picks which of them come on a trip and
 * what lies in what, so a bag's name, color and pockets are set once.
 */
export async function BagsSection({
  spaceKey,
  people,
}: {
  spaceKey: string;
  people: Person[];
}) {
  const bags = sortBags(await listHouseholdBags(spaceKey), people);
  const big = bags.filter((bag) => !isOrganizer(bag));
  const small = bags.filter(isOrganizer);
  const tile = (bag: Bag) => (
    <RailItem key={bag.id}>
      <ProfileBag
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
      </ProfileBag>
    </RailItem>
  );

  return (
    <section id="bags" className="scroll-mt-24 pt-4 pb-3">
      <h2 className="text-[15px] font-bold">Bags</h2>
      <Rail label="Bags" className="mt-1">
        {big.length === 0 && (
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
              <BagChoices spaceKey={spaceKey} />
            </Sheet>
          </RailItem>
        )}
        {big.map(tile)}
      </Rail>
      {small.length > 0 && (
        <>
          <h3 className="mt-3 text-sm font-semibold text-muted-foreground">
            Small bags
          </h3>
          <Rail label="Small bags" className="[--tall:3.75rem]">
            {small.map(tile)}
          </Rail>
        </>
      )}
    </section>
  );
}
