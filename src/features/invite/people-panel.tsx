import { Suspense } from "react";
import { QuickAdd } from "@/components/quick-add";
import { Sheet } from "@/components/sheet";
import { TRIP_PEOPLE_ID } from "@/features/navigation/trip-settings";
import { CroquisFigure } from "@/features/outfits/croquis/croquis-figure";
import { figureOf } from "@/features/spaces/avatar";
import { getMe } from "@/features/spaces/me";
import { listPeople } from "@/features/spaces/queries";
import type { Person, Trip } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { addToTrip } from "./actions";
import { OpenPeople } from "./open-people";
import { SendLink } from "./send-link";

function Face({ person, className }: { person: Person; className: string }) {
  return (
    <CroquisFigure
      looks={[]}
      label=""
      crop="face"
      className={cn("stage shrink-0 rounded-full", className)}
      {...figureOf(person.avatar)}
    />
  );
}

/**
 * Who is coming: the one place to add somebody and to send them the link.
 * It sits in the trip's frame, for the menu and the overview to open.
 */
export async function PeoplePanel({
  spaceKey,
  trip,
}: {
  spaceKey: string;
  trip: Pick<Trip, "id" | "name">;
}) {
  const people = await listPeople(spaceKey);
  return (
    <Sheet
      title="Who’s coming"
      triggerId={TRIP_PEOPLE_ID}
      triggerLabel="Who’s coming"
      triggerClassName="hidden"
      trigger={null}
    >
      <ul className="divide-y divide-border">
        {people.map((person) => (
          <li key={person.id} className="flex min-h-14 items-center gap-3 py-2">
            <Face person={person} className="size-10" />
            <span className="as-typed min-w-0 flex-1 truncate font-semibold">
              {person.name}
            </span>
            <Suspense fallback={null}>
              <You spaceKey={spaceKey} personId={person.id} />
            </Suspense>
          </li>
        ))}
      </ul>
      <div className="mt-3">
        <QuickAdd
          onAdd={addToTrip.bind(null, spaceKey)}
          label="Add someone"
          placeholder="Add someone by first name"
        />
        <p className="mt-2 text-sm text-muted-foreground">
          You can plan and pack for them before they open anything.
        </p>
      </div>
      <div className="mt-5 border-t border-border pt-5">
        <SendLink spaceKey={spaceKey} tripId={trip.id} tripName={trip.name} />
        <p className="mt-3 text-sm text-muted-foreground">
          It opens this trip and all your others. Anyone who has it can see and
          change them, so send it only to people coming along.
        </p>
      </div>
    </Sheet>
  );
}

/** As many faces, or names, as fit on one line of a phone. */
const FEW = 3;

/** Who is coming, on the overview: their faces, and the way to add more. */
export function PeopleRow({ people }: { people: Person[] }) {
  return (
    <li>
      <OpenPeople>
        <span className="min-w-0 flex-1 text-left">
          <span className="block font-semibold whitespace-nowrap">
            Who’s coming
          </span>
          <span className="as-typed mt-0.5 block truncate text-sm text-muted-foreground">
            {people.length > FEW
              ? `${people.length} people`
              : people.map(({ name }) => name).join(", ")}
          </span>
        </span>
        <span className="flex shrink-0 -space-x-2">
          {people.slice(0, FEW).map((person) => (
            <Face
              key={person.id}
              person={person}
              className="size-9 ring-2 ring-card"
            />
          ))}
        </span>
      </OpenPeople>
    </li>
  );
}

async function You({
  spaceKey,
  personId,
}: {
  spaceKey: string;
  personId: string;
}) {
  const me = await getMe(spaceKey);
  return me?.id === personId ? <span className="tag">You</span> : null;
}
