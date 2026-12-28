import { BedDouble, Plus } from "lucide-react";
import type { Metadata } from "next";
import { QuickAdd } from "@/components/quick-add";
import { Sheet } from "@/components/sheet";
import { CalendarLink } from "@/features/calendar/calendar-link";
import { quickAddActivity, saveActivity } from "@/features/itinerary/actions";
import { ActivityCard } from "@/features/itinerary/activity-card";
import { ActivityForm } from "@/features/itinerary/activity-form";
import { DayHeading } from "@/features/itinerary/day-heading";
import { buildItinerary, stayName } from "@/features/itinerary/days";
import { listActivities } from "@/features/itinerary/queries";
import { getOutfitLinks } from "@/features/outfits/queries";
import { getTrip } from "@/features/trips/queries";
import { DayWeather } from "@/features/weather/day-weather";
import { getForecast } from "@/features/weather/forecast";
import { formatWeekday } from "@/lib/dates";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Plan" };

export default async function ItineraryPage({
  params,
}: {
  params: Promise<{ spaceKey: string; tripId: string }>;
}) {
  const { spaceKey, tripId } = await params;
  const [trip, activities, outfitLinks] = await Promise.all([
    getTrip(spaceKey, tripId),
    listActivities(spaceKey, tripId),
    getOutfitLinks(spaceKey, tripId),
  ]);
  const days = buildItinerary(trip, activities);
  const forecast = await getForecast(
    trip.destination,
    days[0].day,
    days[days.length - 1].day,
  );
  const outfitsFor = (activityId: string) =>
    outfitLinks.activities
      .filter((link) => link.activity_id === activityId)
      .flatMap(
        (link) =>
          outfitLinks.outfits.find((outfit) => outfit.id === link.outfit_id) ??
          [],
      );

  return (
    <div className="space-y-10">
      {trip.notes && (
        <p className="card whitespace-pre-line p-4 text-muted">{trip.notes}</p>
      )}
      {days.map(({ day, activities, staying, checkingOut }) => {
        const plans = activities.filter((a) => a.status !== "idea");
        const maybes = activities.filter((a) => a.status === "idea");
        return (
          <section key={day} aria-label={formatWeekday(day)}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <DayHeading day={day}>
                {forecast?.days[day] && (
                  <DayWeather weather={forecast.days[day]} />
                )}
              </DayHeading>
              <Sheet
                title="New plan"
                triggerLabel={`Add a detailed plan for ${formatWeekday(day)}`}
                triggerClassName="grid size-11 cursor-pointer place-items-center rounded-full text-muted hover:bg-line/50"
                trigger={<Plus className="size-5" />}
              >
                <ActivityForm
                  action={saveActivity.bind(null, spaceKey, tripId, null)}
                  day={day}
                />
              </Sheet>
            </div>

            <div className="space-y-2.5">
              {checkingOut.map((stay) => (
                <p key={stay.id} className="text-sm text-muted">
                  Check out of {stayName(stay.title)}
                </p>
              ))}
              {plans.map((activity, index) => (
                <ActivityCard
                  key={activity.id}
                  activity={activity}
                  spaceKey={spaceKey}
                  tripId={tripId}
                  outfits={outfitsFor(activity.id)}
                  temperature={
                    forecast?.hours[
                      `${activity.day}T${activity.start_time?.slice(0, 2)}`
                    ]
                  }
                  comingFrom={
                    plans.slice(0, index).findLast((plan) => plan.location)
                      ?.location
                  }
                />
              ))}
              {maybes.length > 0 && (
                <div className="space-y-2.5 pt-1">
                  <p className="eyebrow">Maybe</p>
                  {maybes.map((activity) => (
                    <ActivityCard
                      key={activity.id}
                      activity={activity}
                      spaceKey={spaceKey}
                      tripId={tripId}
                      outfits={outfitsFor(activity.id)}
                    />
                  ))}
                </div>
              )}
              <QuickAdd
                onAdd={quickAddActivity.bind(null, spaceKey, tripId, day)}
                label={`Add a plan for ${formatWeekday(day)}`}
                placeholder={
                  activities.length === 0
                    ? "Dinner 7pm, or “sushi?” for a maybe"
                    : "Add another…"
                }
              />
              {staying.map((stay) => (
                <p
                  key={stay.id}
                  className="flex items-center gap-1.5 pt-1 text-sm text-muted"
                >
                  <BedDouble className="size-4" /> Tonight:{" "}
                  {stayName(stay.title)}
                </p>
              ))}
            </div>
          </section>
        );
      })}
      <footer className="space-y-3">
        <CalendarLink path={routes.calendar(spaceKey, tripId)} />
        <p className="text-center text-xs text-muted">
          Your calendar keeps itself up to date as the plan changes.
          {forecast && (
            <>
              {" "}
              Weather for {forecast.place} by{" "}
              <a
                href="https://open-meteo.com/"
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                Open-Meteo
              </a>
              .
            </>
          )}
        </p>
      </footer>
    </div>
  );
}
