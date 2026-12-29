import "server-only";
import { sceneOfPlan } from "@/features/pictures/lands";
import { sceneFiles } from "@/features/pictures/scene-files";
import { listStops } from "@/features/stops/queries";
import type { Activity, Trip } from "@/lib/database.types";
import { eachDay } from "@/lib/dates";
import { daysOf } from "../carousel/days-of";
import { lightOf } from "../carousel/place-behind";
import { placeInDay } from "../place";
import type { OutfitView } from "../queries";
import styles from "./room.module.css";

/**
 * What is outside her window: the place where this look is worn, in the light
 * of that hour. Without a plan that is wherever the trip is on its day.
 */
export async function WindowView({
  spaceKey,
  trip,
  outfit,
  activities,
}: {
  spaceKey: string;
  trip: Trip;
  outfit: OutfitView;
  activities: Activity[];
}) {
  const stops = await listStops(spaceKey, trip.id);
  const placeOn = await daysOf(
    trip,
    eachDay(trip.start_date, trip.end_date),
    activities,
    stops,
  );
  const plan = outfit.plans[0] ?? null;
  const { land, sun } = placeOn(plan?.day ?? outfit.day);
  const { phone } = sceneFiles(
    sceneOfPlan(plan, land),
    lightOf(placeInDay(outfit, plan), sun),
  );
  // The window is as narrow as a phone on every screen.
  // biome-ignore lint/performance/noImgElement: it only decorates, and is small already
  return <img src={phone} alt="" draggable={false} className={styles.place} />;
}
