import "server-only";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { townIn } from "@/features/day-list/town";
import { buildItinerary } from "@/features/itinerary/days";
import { listActivities } from "@/features/itinerary/queries";
import { nightsOf } from "@/features/itinerary/trip-problems";
import { tripMenu } from "@/features/navigation/queries";
import type { Days } from "@/features/navigation/trip-views";
import { buildOutfitViews, getOutfitLinks } from "@/features/outfits/queries";
import { listPackingItems } from "@/features/packing/queries";
import { landOn, landsOf } from "@/features/pictures/lands";
import { sceneFiles } from "@/features/pictures/scene-files";
import { NIGHTS } from "@/features/sky/nights";
import { listPeople } from "@/features/spaces/queries";
import { listStops } from "@/features/stops/queries";
import { type Leg, layOutRoute } from "@/features/stops/route";
import { inTime } from "@/features/travel/conditions";
import { getTrip } from "@/features/trips/queries";
import { getRouteForecast } from "@/features/weather/forecast";
import { townFor, withoutTown } from "@/features/weather/town-for";
import { visitorNow } from "@/lib/visitor-clock";
import { Calendar } from "./calendar";
import type { CalendarPlace } from "./calendar-plan";
import { readCalendar } from "./read-plans";

/** Gathers the whole trip for the calendar, which zooms without asking again. */
export async function TripCalendar({
  spaceKey,
  tripId,
  days,
  day,
  who,
  withLooks,
  tools,
  add,
}: {
  spaceKey: string;
  tripId: string;
  /** How many days the address asks for. */
  days: Days;
  /** The day in the address, if any. */
  day: string | undefined;
  /** Whose looks are shown: one person's, or everyone's when left out. */
  who: string | undefined;
  withLooks: boolean;
  /** The strip's own: how to look at the trip, and its add button. */
  tools: ReactNode;
  add: ReactNode;
}) {
  const [trip, stops, activities, links, items, people, now, menu, sent] =
    await Promise.all([
      getTrip(spaceKey, tripId),
      listStops(spaceKey, tripId),
      listActivities(spaceKey, tripId),
      getOutfitLinks(spaceKey, tripId),
      listPackingItems(spaceKey, tripId),
      listPeople(spaceKey),
      visitorNow(),
      tripMenu(spaceKey, tripId),
      headers(),
    ]);
  const itinerary = buildItinerary(trip, activities);
  const allDays = itinerary.map(({ day }) => day);
  const legs = layOutRoute(stops, allDays);
  // With no stops named, the first address that says its town will do.
  const somewhere =
    activities.map((plan) => townIn(plan.location)).find(Boolean) ?? null;
  const forecast = await inTime(
    getRouteForecast(
      legs.length > 0
        ? legs.map(({ stop, from, to }) => ({
            place: townFor(stop.place, activities),
            from,
            to,
          }))
        : somewhere
          ? [{ place: somewhere, from: trip.start_date, to: trip.end_date }]
          : [],
    ),
  );

  const lands = landsOf({ trip, stops, plans: activities });
  const placeOf = (
    leg: Leg | undefined,
    from: string,
    to: string,
  ): CalendarPlace => {
    const { scene } = landOn(lands, from);
    return {
      // "Seattle" of "Seattle, WA": the sign is small.
      name: leg?.stop.place.split(",")[0].trim() || null,
      from: allDays.indexOf(from),
      to: allDays.indexOf(to),
      scenery: sceneFiles(scene).computer,
      night: NIGHTS[scene],
    };
  };
  const places =
    legs.length > 0
      ? legs.map((leg) => placeOf(leg, leg.from, leg.to))
      : [placeOf(undefined, allDays[0], allDays[allDays.length - 1])];

  return (
    <Calendar
      spaceKey={spaceKey}
      trip={{
        id: trip.id,
        name: trip.name,
        start_date: trip.start_date,
        end_date: trip.end_date,
        travel_mode: trip.travel_mode,
      }}
      menu={menu}
      span={days}
      openOn={day}
      days={readCalendar({
        itinerary,
        activities,
        outfits: buildOutfitViews(links, items, activities),
        people,
        who: people.some(({ id }) => id === who) ? who : undefined,
        withLooks,
        nights: nightsOf(trip, now?.slice(0, 10)),
        highOn: (on) => forecast?.days[on]?.high ?? null,
        isSnowyOn: (on) => landOn(lands, on).scene.startsWith("snowy"),
      })}
      places={places}
      weatherFor={forecast?.place ?? null}
      noTown={withoutTown(
        legs.map(({ stop }) => stop.place),
        activities,
      )}
      nowOnServer={now}
      isPhoneOnServer={/mobile/i.test(sent.get("user-agent") ?? "")}
      withLooks={withLooks}
      tools={tools}
      add={add}
    />
  );
}
