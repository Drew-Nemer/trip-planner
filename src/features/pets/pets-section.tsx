import { Rail, RailItem } from "@/components/kit/rail";
import { StandingTile, TILE_BUTTON } from "@/components/standing-tile";
import { getSpace } from "@/features/spaces/queries";
import { setPetsOn } from "./actions";
import { AddPet, EditPet } from "./pet-panel";
import { PetPicture } from "./pet-picture";
import { PetsOnOff } from "./pets-switch";
import { listPets } from "./queries";

/**
 * The household's pets, each as its own animal. A pet added here is there on
 * every trip, with its lists and care notes. The switch turns all of it off
 * for a household with no pets to think about; they stay here, greyed out,
 * for when it goes back on.
 */
export async function PetsSection({ spaceKey }: { spaceKey: string }) {
  const [space, pets] = await Promise.all([
    getSpace(spaceKey),
    listPets(spaceKey),
  ]);
  const rail = (faded: boolean) => (
    <Rail label="Pets" className="mt-1">
      {pets.map((pet) => (
        <RailItem key={pet.id}>
          <EditPet
            pet={pet}
            spaceKey={spaceKey}
            opensWhenNew
            triggerClassName={TILE_BUTTON}
            trigger={
              <StandingTile
                faded={faded}
                picture={<PetPicture kind={pet.kind} className="h-18" />}
                name={pet.name}
              />
            }
          />
        </RailItem>
      ))}
      {pets.length === 0 && (
        <RailItem>
          <AddPet
            spaceKey={spaceKey}
            triggerClassName={TILE_BUTTON}
            trigger={
              <StandingTile
                faded
                picture={<PetPicture kind="cat" className="h-18" />}
                name="Add a pet"
              />
            }
          />
        </RailItem>
      )}
    </Rail>
  );
  return (
    <section
      id="pets"
      className="scroll-mt-24 border-t border-border pt-1.5 pb-3"
    >
      {pets.length === 0 ? (
        <>
          <h2 className="pt-2.5 text-[15px] font-bold">Pets</h2>
          {rail(false)}
        </>
      ) : (
        <PetsOnOff
          on={space.pets_on}
          name="Pets"
          onChange={setPetsOn.bind(null, spaceKey)}
          title={<h2 className="text-[15px] font-bold">Pets</h2>}
          whenOn={rail(false)}
          whenOff={rail(true)}
        />
      )}
    </section>
  );
}
