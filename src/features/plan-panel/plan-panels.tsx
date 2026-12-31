import type { ReactNode } from "react";
import { gmailClient } from "@/features/gmail/google";
import { getTripChecks } from "@/features/itinerary/check-queries";
import { buildItinerary } from "@/features/itinerary/days";
import { isReturn, isTimeIn } from "@/features/itinerary/kinds";
import { mapQuery } from "@/features/itinerary/maps";
import { PlanNotices } from "@/features/itinerary/plan-notice";
import { listActivities } from "@/features/itinerary/queries";
import { getShownTimings } from "@/features/itinerary/shown-timings";
import { isWornIn, shownChoice } from "@/features/outfits/choices";
import { slotFor } from "@/features/outfits/garments";
import { getOutfitLinks } from "@/features/outfits/queries";
import { inNoBag } from "@/features/packing/group";
import { listBags, listPackingItems } from "@/features/packing/queries";
import { OwnPhotos } from "@/features/photos/own-photos";
import { listPhotos } from "@/features/photos/store";
import { landOn, landsOf, sceneOfPlan } from "@/features/pictures/lands";
import { getMe } from "@/features/spaces/me";
import { listPeople } from "@/features/spaces/queries";
import { allStillOpen } from "@/features/still-open/open";
import { StillOpenPlans } from "@/features/still-open/still-open-plans";
import { listStops } from "@/features/stops/queries";
import { layOutRoute, legOn } from "@/features/stops/route";
import { getConditions } from "@/features/travel/conditions";
import { getGround } from "@/features/travel/queries";
import { departsBy, slowedBySnow, usualSpare } from "@/features/travel/spare";
import { isTheJourney, ownGetReady } from "@/features/travel/timing";
import { endOf, wayBack, wayToBed } from "@/features/travel/ways";
import { getTrip } from "@/features/trips/queries";
import type { Activity } from "@/lib/database.types";
import { visitorNow } from "@/lib/visitor-clock";
import { PanelHost } from "./panel-host";
import { problemOf } from "./problems";
import type { OpenableLook, OpenablePlan, SetsOff } from "./types";

/** False for a drive that is the plan itself, and for time spent in. */
const isReached = (plan: Activity) => !isTheJourney(plan) && !isTimeIn(plan);

/**
 * Wrap a page in this and any plan on it can be opened: put `OpenPlan` with
 * the plan's id around whatever should be tapped. There is one panel for the
 * whole page, so a list, a calendar and a board all open the same one. What
 * it needs is read once per request, however many places ask for it.
 */
export async function PlanPanels({
  spaceKey,
  tripId,
  children,
}: {
  spaceKey: string;
  tripId: string;
  children: ReactNode;
}) {
  const [
    trip,
    stops,
    activities,
    links,
    packingItems,
    { onTrip: bags },
    people,
    timings,
    photos,
    tickets,
    me,
    nowOnServer,
    conditions,
    { findings },
    { ground, known },
  ] = await Promise.all([
    getTrip(spaceKey, tripId),
    listStops(spaceKey, tripId),
    listActivities(spaceKey, tripId),
    getOutfitLinks(spaceKey, tripId),
    listPackingItems(spaceKey, tripId),
    listBags(spaceKey, tripId),
    listPeople(spaceKey),
    getShownTimings(spaceKey, tripId),
    listPhotos(spaceKey, tripId),
    listPhotos(spaceKey, tripId, "ticket"),
    getMe(spaceKey),
    visitorNow(),
    getConditions(spaceKey, tripId),
    getTripChecks(spaceKey, tripId),
    getGround(spaceKey, tripId),
  ]);
  const itinerary = buildItinerary(trip, activities);
  const days = itinerary.map(({ day }) => day);
  const legs = layOutRoute(stops, days);

  const lands = landsOf({ trip, stops, plans: activities });
  const open = allStillOpen(findings, activities);

  const plans: OpenablePlan[] = itinerary.flatMap(
    ({ day, activities: onDay }, at) => {
      const town = legOn(legs, day)?.stop.place;
      // A day that changes places still begins where they woke up.
      const slept = itinerary[at - 1]?.staying.find(
        (stay) => stay.status !== "idea" && stay.status !== "skipped",
      );
      const setsOff = (before: Activity): SetsOff => {
        const end = endOf(before, ground);
        // A train's place on the map is where it left from.
        const plan = end.point ? before : { ...before, lat: null, lon: null };
        return { plan, findOnMap: end.findOnMap };
      };
      const backOf = (activity: Activity, after: Activity[]) => {
        // A journey goes somewhere else, and "Directions" back to the bed they
        // left would be the only button on the ride home.
        if (activity.category === "travel") return null;
        const way = wayBack(activity, ground, known);
        const goesOn = after.some(
          (next) =>
            next.status !== "idea" &&
            next.status !== "skipped" &&
            next.category !== "lodging" &&
            !isTimeIn(next) &&
            !ground.apart?.(activity, next),
        );
        return way && { way, ends: !goesOn };
      };
      return onDay.map((activity, index) => {
        const timing = timings.get(activity.id);
        // The way starts where its minutes and miles are counted from.
        const before = timing?.fromId
          ? activities.find(({ id }) => id === timing.fromId)
          : (onDay
              .slice(0, index)
              .findLast(
                (other) =>
                  (other.location || other.arrives_at) &&
                  other.status !== "idea" &&
                  other.status !== "skipped",
              ) ?? slept);
        const later = itinerary.filter(
          (night) =>
            night.day > day &&
            night.staying.some(({ id }) => id === activity.id),
        );
        return {
          activity,
          timing,
          reaching: isReached(activity)
            ? {
                departs: departsBy(activity),
                usualSpare:
                  activity.start_time && !isReturn(activity)
                    ? usualSpare(activity, trip.travel_mode, conditions)
                    : null,
                snow: slowedBySnow(activity, trip.travel_mode, conditions),
              }
            : null,
          readyAt: ownGetReady(activity, onDay)?.start_time ?? null,
          findOnMap: mapQuery(activity, town),
          from: before ? setsOff(before) : null,
          nights: Object.fromEntries(
            later.map((night) => {
              const last = wayToBed(ground, night.day, known);
              const from = night.activities.find(
                ({ id }) => id === last?.planId,
              );
              return [
                night.day,
                {
                  from: from ? setsOff(from) : null,
                  minutes: last?.minutes ?? null,
                },
              ];
            }),
          ),
          back: backOf(activity, onDay.slice(index + 1)),
          problem: problemOf(findings, activity.id),
          open: open[activity.id] ?? null,
          worn: links.activities
            .filter((link) => link.activity_id === activity.id)
            .map((link) => link.outfit_id),
          photo: photos.get(activity.id) ?? null,
          ticket: tickets.get(activity.id) ?? null,
          scene: sceneOfPlan(activity, landOn(lands, day)),
        };
      });
    },
  );

  const items = new Map(packingItems.map((item) => [item.id, item]));
  const loose = new Set(inNoBag(packingItems, bags));
  const looks: OpenableLook[] = links.outfits.map((outfit) => ({
    outfit,
    pieces: links.items
      .filter(
        (link) =>
          link.outfit_id === outfit.id &&
          isWornIn(link.choices, shownChoice(outfit)),
      )
      .flatMap((link) => items.get(link.packing_item_id) ?? [])
      .map((item) => ({
        id: item.id,
        name: item.name,
        slot: slotFor(item),
        look: item.look,
        packed: item.packed,
        packed_at: item.packed_at,
        wearing: item.wearing,
        loose: loose.has(item) ? item : undefined,
      })),
  }));

  return (
    <OwnPhotos photos={Object.fromEntries(photos)}>
      <PlanNotices>
        <PanelHost
          spaceKey={spaceKey}
          tripId={tripId}
          tripMode={trip.travel_mode}
          start_date={trip.start_date}
          end_date={trip.end_date}
          days={days}
          plans={plans}
          looks={looks}
          bags={bags}
          people={people}
          me={me?.id ?? null}
          home={ground.home?.home ?? null}
          nowOnServer={nowOnServer}
          canReadMail={gmailClient() !== null}
        >
          <StillOpenPlans open={open}>{children}</StillOpenPlans>
        </PanelHost>
      </PlanNotices>
    </OwnPhotos>
  );
}
