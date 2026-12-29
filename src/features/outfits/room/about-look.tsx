import type { ReactNode } from "react";
import { OBJECTS } from "@/features/pictures/set";
import { pickPicture, planPictures } from "@/features/pictures/subjects";
import type { Activity } from "@/lib/database.types";
import { formatShortDay, formatTime, formatWeekday } from "@/lib/dates";
import { MAX_CHOICES } from "../choices";
import { noteOf } from "../note-of";
import { DAY_PARTS, partOf, placeAtEnd, placeInDay } from "../place";
import type { OutfitView } from "../queries";
import { canWearFor } from "../wardrobe/one-day";
import { AboutPanel, type WornTo } from "./about-panel";

const PART_OBJECTS = {
  morning: OBJECTS.wake,
  afternoon: OBJECTS.fire,
  evening: OBJECTS.sleep,
};

/** "Sat 7:30 PM, Harrison’s", under the plan's own name. */
function whenAndWhere({ day, start_time, location }: Activity): string {
  const on = formatWeekday(day).slice(0, 3);
  return [
    start_time ? `${on} ${formatTime(start_time)}` : on,
    // An address begins with the place's name.
    location?.split(",")[0].trim(),
  ]
    .filter(Boolean)
    .join(", ");
}

const planRow = (plan: Activity): WornTo => ({
  id: plan.id,
  title: plan.title,
  line: whenAndWhere(plan),
  day: plan.day,
  place: placeInDay({ day_place: null, time_of_day: null }, plan),
  picture: pickPicture(planPictures(plan), OBJECTS) ?? OBJECTS.suitcase,
});

/**
 * Another look for the same plan that this one can be made a choice of: the
 * oldest of the same person's with something on and room for it.
 */
const looksBeside = (outfit: OutfitView, all: OutfitView[]) =>
  all.find(
    (look) =>
      look.id !== outfit.id &&
      look.person_id === outfit.person_id &&
      !look.locked &&
      look.pieces.length > 0 &&
      look.choice_count + outfit.choice_count <= MAX_CHOICES &&
      look.plans.some(({ id }) => outfit.plans.some((plan) => plan.id === id)),
  );

/**
 * What can't be seen on her: the look's name, what she wears it to and a
 * note. Its clothes are changed in the room, not here.
 */
export function AboutLook({
  spaceKey,
  outfit,
  all,
  activities,
  days,
  place,
  whose,
}: {
  spaceKey: string;
  outfit: OutfitView;
  /** Every look of the trip. */
  all: OutfitView[];
  activities: Activity[];
  days: string[];
  /** Moves a look without a plan earlier or later in its day. */
  place?: ReactNode;
  /** Says whose it is, while it is nobody's. */
  whose?: ReactNode;
}) {
  const isWorn = outfit.pieces.length > 0;
  const beside = isWorn ? looksBeside(outfit, all) : undefined;
  const alone = outfit.plans.length === 0 && outfit.day;
  const part = partOf(placeInDay(outfit));
  return (
    <AboutPanel
      key={outfit.id}
      spaceKey={spaceKey}
      tripId={outfit.trip_id}
      look={{
        id: outfit.id,
        name: outfit.name,
        ownName: outfit.own_name,
        note: noteOf(outfit),
        choices: outfit.choice_count,
      }}
      worn={outfit.plans.map(planRow)}
      noPlan={
        alone
          ? {
              line: `${formatWeekday(alone).slice(0, 3)} ${part}`,
              picture: PART_OBJECTS[part],
              day: alone,
              place: placeInDay(outfit),
            }
          : null
      }
      place={place}
      whose={whose}
      days={days.map((day) => {
        const plans = activities.filter(
          (plan) => plan.day === day && canWearFor(plan),
        );
        const taken = [
          ...plans.map((plan) => planRow(plan).place),
          ...all
            .filter((look) => look.day === day && look.id !== outfit.id)
            .map((look) => placeInDay(look)),
        ];
        return {
          day,
          label: formatShortDay(day),
          plans: plans.map(planRow),
          parts: DAY_PARTS.map(({ key, label }) => ({
            label,
            place: placeAtEnd(key, taken),
          })),
        };
      })}
      canCopy={isWorn}
      beside={
        beside && {
          id: beside.id,
          name: beside.name,
          choices: beside.choice_count,
        }
      }
    />
  );
}
