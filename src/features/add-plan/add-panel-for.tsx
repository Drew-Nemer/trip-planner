import { CheckGmail } from "@/features/gmail/check-gmail";
import { gmailClient } from "@/features/gmail/google";
import { getTripChecks } from "@/features/itinerary/check-queries";
import { buildItinerary } from "@/features/itinerary/days";
import { listActivities } from "@/features/itinerary/queries";
import { openPoints } from "@/features/next-step/open-points";
import { getOutfitLinks } from "@/features/outfits/queries";
import { canWearFor } from "@/features/outfits/wardrobe/one-day";
import { sortBags } from "@/features/packing/bags";
import { forLeg, legOf } from "@/features/packing/leg";
import { listBags, listPackingItems } from "@/features/packing/queries";
import { readTripFacts } from "@/features/packing/suggest/read";
import { getMe } from "@/features/spaces/me";
import { getSpace, listPeople } from "@/features/spaces/queries";
import { isWaiting } from "@/features/still-open/unbooked";
import { listStops } from "@/features/stops/queries";
import { layOutRoute } from "@/features/stops/route";
import { getTrip } from "@/features/trips/queries";
import { eachDay } from "@/lib/dates";
import { visitorNow } from "@/lib/visitor-clock";
import { AddPanel } from "./add-panel";
import type { Dressable } from "./other-chips";
import { plansIn } from "./to-change";

/** The add panel for one trip, with all there is to choose from. */
export async function AddPanelFor({
  spaceKey,
  tripId,
}: {
  spaceKey: string;
  tripId: string;
}) {
  const [
    trip,
    plans,
    links,
    people,
    bags,
    items,
    now,
    space,
    me,
    stops,
    checks,
  ] = await Promise.all([
    getTrip(spaceKey, tripId),
    listActivities(spaceKey, tripId),
    getOutfitLinks(spaceKey, tripId),
    listPeople(spaceKey),
    listBags(spaceKey, tripId),
    listPackingItems(spaceKey, tripId),
    visitorNow(),
    getSpace(spaceKey),
    getMe(spaceKey),
    listStops(spaceKey, tripId),
    getTripChecks(spaceKey, tripId),
  ]);
  const dressed = new Set(links.activities.map((link) => link.activity_id));
  const days = eachDay(trip.start_date, trip.end_date);
  const itinerary = buildItinerary(trip, plans);
  const leg = legOf(trip);
  return (
    <AddPanel
      spaceKey={spaceKey}
      tripId={tripId}
      days={days}
      plans={itinerary.flatMap((day) =>
        day.activities.filter(canWearFor).map(
          (plan): Dressable => ({
            id: plan.id,
            title: plan.title,
            day: plan.day,
            start_time: plan.start_time,
            dressed: dressed.has(plan.id),
          }),
        ),
      )}
      placed={plans.filter(
        (plan) => plan.location !== null || plan.category === "lodging",
      )}
      waiting={plans.filter(isWaiting)}
      planned={plansIn(itinerary)}
      toPack={{
        // The same things, and as much of each, as the number in the menu goes
        // by: what they wear on the way there isn't to pack.
        things: forLeg(
          items
            .filter(({ wearing }) => !wearing)
            .map(({ id, packed, packed_at, home, home_at }) => ({
              id,
              packed,
              packed_at,
              home,
              home_at,
            })),
          leg,
        ),
        leg,
        until: trip.repacking_since ? trip.end_date : trip.start_date,
      }}
      toSettle={openPoints({
        trip,
        places: layOutRoute(stops, days).map(({ stop, from, to }) => ({
          name: stop.place,
          from,
          to,
        })),
        plans,
        ...checks,
      }).filter((point) => point.is !== "pack")}
      onTrip={plans
        .filter(({ status }) => status !== "skipped")
        .map(
          ({
            day,
            title,
            notes,
            category,
            start_time,
            place_at,
            status,
            location,
            travel_mode,
          }) => ({
            day,
            title,
            notes,
            category,
            start_time,
            place_at,
            status,
            location,
            travel_mode,
          }),
        )}
      home={space.home ?? null}
      people={people.map(({ id, name, sex }) => ({
        id,
        name,
        sex,
        isMe: id === me?.id,
      }))}
      bags={sortBags(bags.onTrip, people).map(
        ({ id, name, kind, person_id, inside }) => ({
          id,
          name,
          kind,
          person_id,
          inside,
        }),
      )}
      listed={items.map(({ name, quantity, person_id, bag_id }) => ({
        name,
        quantity,
        person_id,
        bag_id,
      }))}
      // Not awaited: no page waits for the weather to show its plus.
      facts={readTripFacts(spaceKey, tripId)}
      nowOnServer={now}
      mail={<CheckGmail spaceKey={spaceKey} tripId={tripId} />}
      canReadMail={gmailClient() !== null}
    />
  );
}
