import Image, { type StaticImageData } from "next/image";
import { BUILDINGS } from "@/features/pictures/building-files";
import { planBuilding } from "@/features/pictures/buildings";
import { OBJECTS } from "@/features/pictures/set";
import { RIDES } from "@/features/pictures/standing";
import { pickPicture, planPictures } from "@/features/pictures/subjects";
import { planObject } from "@/features/plan-panel/track";
import type { Activity } from "@/lib/database.types";
import { cn } from "@/lib/utils";

/**
 * What stands for a plan on its ticket: the ride for a journey, the building
 * for a place to go, as on the trip's path.
 */
function standingFor(plan: Activity): StaticImageData {
  const subjects = planPictures(plan);
  // In the air a plane needs nothing to stand on.
  if (subjects[0] === "plane") return OBJECTS.plane;
  if (plan.category === "travel") {
    const ride = pickPicture(subjects, RIDES);
    if (ride) return ride.image;
  }
  const building = planBuilding(plan);
  // The plain house says "somewhere". On a ticket, a ticket says more.
  return building && (building !== "house" || plan.category === "lodging")
    ? BUILDINGS[building].day
    : planObject(plan);
}

/** The plan's picture, its foot on the lower edge of the box it is put in. */
export function PlanStand({
  plan,
  className,
}: {
  plan: Activity;
  /** Its box: how wide and how high it may be at most. */
  className: string;
}) {
  return (
    <Image
      src={standingFor(plan)}
      alt=""
      unoptimized
      draggable={false}
      className={cn("shrink-0 object-contain object-bottom", className)}
    />
  );
}
