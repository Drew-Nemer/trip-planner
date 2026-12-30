import { setPetThingReady } from "./actions";
import type { PetThing } from "./care";
import { EditThing } from "./edit-thing";
import { ReadyToggle } from "./ready-toggle";

/** One thing on a pet's list: a tap makes it ready, the pencil changes it. */
export function PetThingRow({
  thing,
  petName,
  spaceKey,
  tripId,
}: {
  thing: PetThing;
  petName: string;
  spaceKey: string;
  tripId: string;
}) {
  return (
    <li className="flex items-center">
      <ReadyToggle
        name={thing.name}
        ready={thing.ready}
        onChange={setPetThingReady.bind(null, spaceKey, tripId, thing.id)}
      />
      <EditThing thing={thing} petName={petName} spaceKey={spaceKey} />
    </li>
  );
}
