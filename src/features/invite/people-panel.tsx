import { Suspense } from "react";
import { QuickAdd } from "@/components/quick-add";
import { Sheet } from "@/components/sheet";
import { CroquisFigure } from "@/features/outfits/croquis/croquis-figure";
import { figureOf } from "@/features/spaces/avatar";
import { getMe } from "@/features/spaces/me";
import { listPeople } from "@/features/spaces/queries";
import { getTrip } from "@/features/trips/queries";
import type { Person } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { addToTrip } from "./actions";
import { SendLink } from "./send-link";

/** As many faces as fit beside a trip's title on a phone. */
const FACES = 2;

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
 * Who is coming, as faces beside the trip's title. They open the one place
 * to add somebody and to send them the link.
 */
export async function PeoplePanel({
  spaceKey,
  tripId,
}: {
  spaceKey: string;
  tripId: string;
}) {
  const [people, trip] = await Promise.all([
    listPeople(spaceKey),
    getTrip(spaceKey, tripId),
  ]);
  const more = people.length - FACES;
  return (
    <Sheet
      title="Who’s coming"
      triggerLabel={`Who’s coming: ${people.map(({ name }) => name).join(", ")}. Add someone or send the link`}
      triggerClassName="strip-tool"
      trigger={
        <>
          <span className="flex -space-x-2">
            {people.slice(0, FACES).map((person) => (
              <Face
                key={person.id}
                person={person}
                className="size-7 ring-2 ring-background"
              />
            ))}
          </span>
          {more > 0 && <span className="text-[13px]">+{more}</span>}
        </>
      }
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
