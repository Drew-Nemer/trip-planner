import { MapPin, Plus, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionForm } from "@/components/action-form";
import { ConfirmButton } from "@/components/confirm-button";
import { Field } from "@/components/field";
import { RememberSpace } from "@/components/resume-link";
import { Sheet } from "@/components/sheet";
import { SavedAccounts } from "@/features/accounts/saved-accounts";
import { CroquisFigure } from "@/features/outfits/croquis/croquis-figure";
import { PetsSection } from "@/features/pets/pets-section";
import { addPerson, removePerson, setAvatar } from "@/features/spaces/actions";
import { figureOf } from "@/features/spaces/avatar";
import { FigurePicker } from "@/features/spaces/figure-picker";
import { HomeSection } from "@/features/spaces/home-section";
import { getSpace, listPeople } from "@/features/spaces/queries";
import { ShareLink } from "@/features/spaces/share-link";
import { createTrip } from "@/features/trips/actions";
import { listTrips } from "@/features/trips/queries";
import { TripForm } from "@/features/trips/trip-form";
import { TripTiming } from "@/features/trips/trip-timing";
import { APP_NAME } from "@/lib/app";
import { formatDateRange } from "@/lib/dates";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Trips" };

export default async function SpacePage({
  params,
}: {
  params: Promise<{ spaceKey: string }>;
}) {
  const { spaceKey } = await params;
  const space = await getSpace(spaceKey);
  const [trips, people] = await Promise.all([
    listTrips(spaceKey),
    listPeople(spaceKey),
  ]);

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-8">
      <RememberSpace spaceKey={spaceKey} />
      <p className="eyebrow">{APP_NAME}</p>
      <h1 className="mt-1 font-display text-4xl">{space.name}</h1>

      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-display text-2xl">Trips</h2>
          <Sheet
            title="New trip"
            triggerClassName="btn btn-primary"
            trigger={
              <>
                <Plus className="size-4" /> New trip
              </>
            }
          >
            <TripForm
              action={createTrip.bind(null, spaceKey)}
              submitLabel="Create trip"
            />
          </Sheet>
        </div>

        {trips.length === 0 ? (
          <p className="card p-6 text-muted-foreground">
            No trips yet. Create one and start with whatever you know: a name
            and rough dates are enough.
          </p>
        ) : (
          <ul className="space-y-3">
            {trips.map((trip) => (
              <li key={trip.id}>
                <Link
                  href={routes.overview(spaceKey, trip.id)}
                  className="card block p-5 transition-colors hover:border-pine/40"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-display text-2xl leading-tight">
                      {trip.name}
                    </h3>
                    <TripTiming start={trip.start_date} end={trip.end_date} />
                  </div>
                  <p className="mt-1 text-muted-foreground">
                    {formatDateRange(trip.start_date, trip.end_date)}
                  </p>
                  {trip.places.length > 0 && (
                    <p className="mt-0.5 flex items-center gap-1.5 text-muted-foreground">
                      <MapPin className="size-4 shrink-0" />
                      {trip.places.join(" → ")}
                    </p>
                  )}
                  {trip.toPack > 0 && (
                    <div className="mt-4">
                      <div className="h-1.5 overflow-hidden rounded-full bg-line">
                        <div
                          className="h-full rounded-full bg-pine"
                          style={{
                            width: `${(trip.packed / trip.toPack) * 100}%`,
                          }}
                        />
                      </div>
                      <p className="mt-1.5 text-xs text-muted-foreground">
                        {trip.packed} of {trip.toPack} packed
                        {trip.repacking_since && " to go home"}
                      </p>
                    </div>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="people" className="mt-10">
        <h2 className="font-display text-2xl">Who’s planning</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Anyone with the invite link can see and edit everything here. Share it
          only with the people coming along.
        </p>
        <ul className="mt-4 flex flex-wrap gap-2">
          {people.map((person) => (
            <li key={person.id} className="chip py-0.5 pr-1 pl-1">
              <Sheet
                title={`${person.name}’s figure`}
                triggerLabel={`${person.name}’s figure`}
                triggerClassName="flex min-h-9 cursor-pointer items-center gap-1.5"
                trigger={
                  <>
                    <CroquisFigure
                      looks={[]}
                      label=""
                      crop="face"
                      className="size-8 rounded-full bg-card"
                      {...figureOf(person.avatar)}
                    />
                    {person.name}
                  </>
                }
              >
                <FigurePicker
                  name={person.name}
                  avatar={person.avatar}
                  onChange={setAvatar.bind(null, spaceKey, person.id)}
                />
              </Sheet>
              <ConfirmButton
                action={removePerson.bind(null, spaceKey, person.id)}
                confirmLabel={`Remove ${person.name}?`}
                className="grid min-h-7 min-w-7 cursor-pointer place-items-center rounded-full px-1.5 text-xs text-muted-foreground hover:bg-line/60"
              >
                <X className="size-3.5" aria-label={`Remove ${person.name}`} />
              </ConfirmButton>
            </li>
          ))}
          <li>
            <Sheet
              title="Add a person"
              triggerClassName="chip cursor-pointer border-dashed text-muted-foreground hover:border-pine/40"
              trigger={
                <>
                  <Plus className="size-4" /> Add
                </>
              }
            >
              <ActionForm
                action={addPerson.bind(null, spaceKey)}
                submitLabel="Add"
                className="space-y-4"
              >
                <Field label="First name">
                  <input
                    name="name"
                    className="input"
                    required
                    maxLength={40}
                  />
                </Field>
              </ActionForm>
            </Sheet>
          </li>
        </ul>
        <div className="mt-4">
          <ShareLink spaceKey={spaceKey} />
        </div>
        <Suspense fallback={null}>
          <SavedAccounts spaceKey={spaceKey} />
        </Suspense>
      </section>
      <HomeSection spaceKey={spaceKey} />
      <PetsSection spaceKey={spaceKey} />
    </main>
  );
}
