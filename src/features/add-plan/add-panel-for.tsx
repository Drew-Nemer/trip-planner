import { CheckGmail } from "@/features/gmail/check-gmail";
import { gmailClient } from "@/features/gmail/google";
import { buildItinerary } from "@/features/itinerary/days";
import { listActivities } from "@/features/itinerary/queries";
import { getOutfitLinks } from "@/features/outfits/queries";
import { canWearFor } from "@/features/outfits/wardrobe/one-day";
import { sortBags } from "@/features/packing/bags";
import { listBags, listPackingItems } from "@/features/packing/queries";
import { readTripFacts } from "@/features/packing/suggest/read";
import { getMe } from "@/features/spaces/me";
import { getSpace, listPeople } from "@/features/spaces/queries";
import { isWaiting } from "@/features/still-open/unbooked";
import { getTrip } from "@/features/trips/queries";
import { eachDay } from "@/lib/dates";
import { visitorNow } from "@/lib/visitor-clock";
import { AddPanel } from "./add-panel";
import type { Dressable } from "./other-chips";

/** The add panel for one trip, with all there is to choose from. */
export async function AddPanelFor({
  spaceKey,
  tripId,
}: {
  spaceKey: string;
  tripId: string;
}) {
  const [trip, plans, links, people, bags, items, now, space, me] =
    await Promise.all([
      getTrip(spaceKey, tripId),
      listActivities(spaceKey, tripId),
      getOutfitLinks(spaceKey, tripId),
      listPeople(spaceKey),
      listBags(spaceKey, tripId),
      listPackingItems(spaceKey, tripId),
      visitorNow(),
      getSpace(spaceKey),
      getMe(spaceKey),
    ]);
  const dressed = new Set(links.activities.map((link) => link.activity_id));
  return (
    <AddPanel
      spaceKey={spaceKey}
      tripId={tripId}
      days={eachDay(trip.start_date, trip.end_date)}
      plans={buildItinerary(trip, plans).flatMap((day) =>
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
