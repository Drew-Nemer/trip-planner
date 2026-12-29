import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RememberSpace } from "@/components/resume-link";
import { googleSignInOn } from "@/features/accounts/queries";
import { SIGN_IN_FAILED } from "@/features/accounts/sign-in";
import { crowdOf } from "@/features/first-look/crowd";
import { ScenePage, SceneTitle } from "@/features/first-look/scene-page";
import { Stander } from "@/features/first-look/stander";
import { joinTrip } from "@/features/invite/actions";
import { type InviteFrom, readInvite } from "@/features/invite/guest";
import { WhichOne } from "@/features/invite/which-one";
import { tripHome } from "@/features/navigation/trip-home";
import { getMe } from "@/features/spaces/me";
import { getSpace } from "@/features/spaces/queries";
import { listTrips } from "@/features/trips/queries";
import { formatDays } from "@/lib/dates";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "You’re invited" };

/**
 * What an invite link opens. The trip is the welcome, not a sign-up form:
 * its name and dates in its own scenery, and one question. This device
 * remembers the answer, so the same link goes straight to the trip from
 * then on.
 */
export default async function JoinPage({
  params,
  searchParams,
}: {
  params: Promise<{ spaceKey: string; tripId: string }>;
  searchParams: Promise<InviteFrom>;
}) {
  const { spaceKey, tripId } = await params;
  const [space, trips, me, from] = await Promise.all([
    getSpace(spaceKey),
    listTrips(spaceKey),
    getMe(spaceKey),
    searchParams,
  ]);
  // A trip since deleted still leads somewhere: to the others.
  const trip = trips.find((each) => each.id === tripId);
  if (!trip) redirect(routes.space(spaceKey));
  // Back from Google without having signed in: it says so, with the one they
  // chose still in front, and Google or just the trip to go on with.
  const failed = from[SIGN_IN_FAILED] === "failed";
  if (me && !failed) redirect(await tripHome(spaceKey, trip));

  const [crowd, google] = await Promise.all([
    crowdOf(spaceKey, trip),
    googleSignInOn(),
  ]);
  const { sender, guest, people } = readInvite(
    crowd.people,
    me ? { to: me.id } : from,
  );

  return (
    <ScenePage scene={crowd.scene}>
      <RememberSpace spaceKey={spaceKey} name={space.name} invited />
      <header className="px-3.5 pt-7 text-center font-semibold">
        <p>
          {sender ? (
            <>
              <span className="as-typed">{sender}</span> wants you along
            </>
          ) : (
            "You’re invited along"
          )}
        </p>
        <SceneTitle
          size={titleSize(trip.name)}
          className="as-typed mt-0 line-clamp-3"
        >
          {trip.name}
        </SceneTitle>
        <p className="mt-1">{formatDays(trip.start_date, trip.end_date)}</p>
      </header>
      <WhichOne
        people={people.map(({ id, name, figure, looks }) => ({
          id,
          name,
          figure: <Stander looks={looks} figure={figure} tall={300} />,
        }))}
        guest={guest}
        google={google}
        failed={failed}
        onJoin={joinTrip.bind(null, spaceKey, trip.id)}
      />
    </ScenePage>
  );
}

/** A long name gets smaller, so three lines hold it above the scenery. */
function titleSize(name: string) {
  if (name.length > 54) return "small";
  return name.length > 34 ? undefined : "large";
}
