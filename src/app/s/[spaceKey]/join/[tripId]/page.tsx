import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionButton } from "@/components/action-button";
import { RememberSpace } from "@/components/resume-link";
import { saveSpaceToAccount } from "@/features/accounts/actions";
import { joinAs, joinAsNew } from "@/features/invite/actions";
import { WhichOne } from "@/features/invite/which-one";
import { tripHome } from "@/features/navigation/trip-home";
import { CroquisFigure } from "@/features/outfits/croquis/croquis-figure";
import { figureOf } from "@/features/spaces/avatar";
import { getMe } from "@/features/spaces/me";
import { PLAIN_CLOTHES } from "@/features/spaces/plain-clothes";
import { listPeople } from "@/features/spaces/queries";
import { listTrips } from "@/features/trips/queries";
import { StepFrame } from "@/features/welcome/step-frame";
import type { Person } from "@/lib/database.types";
import { formatDays } from "@/lib/dates";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "You’re invited" };

/**
 * What an invite link opens. The trip is the welcome, not a sign-up form:
 * its name and dates, and one question. This device remembers the answer,
 * so the same link goes straight to the trip from then on.
 */
export default async function JoinPage({
  params,
  searchParams,
}: {
  params: Promise<{ spaceKey: string; tripId: string }>;
  searchParams: Promise<{ step?: string }>;
}) {
  const { spaceKey, tripId } = await params;
  const { step } = await searchParams;
  const [trips, people, me] = await Promise.all([
    listTrips(spaceKey),
    listPeople(spaceKey),
    getMe(spaceKey),
  ]);
  // A trip since deleted still leads somewhere: to the others.
  const trip = trips.find((each) => each.id === tripId);
  if (!trip) redirect(routes.space(spaceKey));
  const open = await tripHome(spaceKey, trip);
  if (me && step !== "keep") redirect(open);

  const when = [
    formatDays(trip.start_date, trip.end_date),
    trip.places.join(", "),
  ]
    .filter(Boolean)
    .join(" · ");

  if (me) {
    return (
      <StepFrame title={`You’re in, ${me.name}`} about={when} skip={open}>
        <RememberSpace spaceKey={spaceKey} />
        <FigureOf person={me} className="h-64 w-full" />
        <div className="mt-6 space-y-2">
          <ActionButton
            // Back by way of this page, which knows them by then and leads on.
            action={saveSpaceToAccount.bind(
              null,
              spaceKey,
              routes.join(spaceKey, trip.id),
            )}
            className="btn btn-primary w-full"
          >
            Continue with Google
          </ActionButton>
          <p className="pb-2 text-center text-sm text-muted-foreground">
            So the trip is there on your other devices too.
          </p>
          <Link href={open} className="btn btn-quiet w-full">
            Just open the trip
          </Link>
        </div>
      </StepFrame>
    );
  }

  return (
    <StepFrame
      title={<span className="as-typed italic">{trip.name}</span>}
      about={when}
      skip={open}
    >
      <RememberSpace spaceKey={spaceKey} />
      <h2 className="text-lg font-bold">Which one is you?</h2>
      <p className="mt-0.5 mb-4 text-sm text-muted-foreground">
        So your own things come first. No sign-up.
      </p>
      <WhichOne
        people={people.map((person) => ({
          id: person.id,
          name: person.name,
          figure: <FigureOf person={person} className="h-40 w-full" />,
        }))}
        onPick={joinAs.bind(null, spaceKey, trip.id)}
        onNew={joinAsNew.bind(null, spaceKey, trip.id)}
      />
    </StepFrame>
  );
}

function FigureOf({
  person,
  className,
}: {
  person: Person;
  className: string;
}) {
  return (
    <CroquisFigure
      looks={PLAIN_CLOTHES}
      label=""
      className={`stage block rounded-2xl ${className}`}
      {...figureOf(person.avatar)}
    />
  );
}
