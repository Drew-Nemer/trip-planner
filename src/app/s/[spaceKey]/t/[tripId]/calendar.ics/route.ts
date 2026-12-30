import { buildCalendar } from "@/features/calendar/ics";
import { listActivities } from "@/features/itinerary/queries";
import { getTrip } from "@/features/trips/queries";

/** The trip as a calendar feed. Calendar apps fetch this on their own schedule. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ spaceKey: string; tripId: string }> },
) {
  const { spaceKey, tripId } = await params;
  const [trip, activities] = await Promise.all([
    getTrip(spaceKey, tripId),
    listActivities(spaceKey, tripId),
  ]);
  return new Response(buildCalendar(trip, activities, new Date()), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="trip.ics"',
      "Cache-Control": "private, max-age=300",
    },
  });
}
