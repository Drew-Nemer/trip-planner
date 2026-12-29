import type { ReactNode } from "react";
import { stayPhrase } from "@/features/itinerary/days";
import { PlanImage } from "@/features/photos/own-photos";
import { OBJECTS } from "@/features/pictures/set";
import { OpenPlan } from "@/features/plan-panel/panel-host";
import type { Activity } from "@/lib/database.types";
import { daysBetween } from "@/lib/dates";
import { ROW_COLUMNS, SKY_SOFT } from "./row-style";

const capitalised = (text: string) => text[0].toUpperCase() + text.slice(1);

/** Where they sleep tonight, on the snow in front of the mountains. */
export function Tonight({
  stays,
  day,
  wayBack,
}: {
  stays: Activity[];
  day: string;
  /** Adds the trip back to the last of them, while the day has none. */
  wayBack?: ReactNode;
}) {
  return stays.map((stay, index) => {
    const nights = stay.end_day ? daysBetween(stay.day, stay.end_day) : 0;
    return (
      <div key={stay.id} className={`${ROW_COLUMNS} items-center`}>
        {/* On the snow white alone is hard to read, so it has night behind. */}
        <span
          className={`justify-self-end rounded-lg bg-[#24255c]/72 px-1 text-[0.78rem] leading-5 font-extrabold text-white ${index > 0 ? "sr-only" : ""}`}
        >
          Tonight
        </span>
        <div className="col-start-2 flex min-w-0 items-center gap-2 rounded-2xl border border-white/85 bg-white/86 py-1 pr-2 text-[#111114] shadow-[inset_0_1px_0_rgb(255_255_255/0.9),0_14px_30px_-18px_rgb(34_58_74/0.55)] backdrop-blur-[18px] backdrop-saturate-150">
          <OpenPlan
            id={stay.id}
            night={day}
            className="press flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 pl-2.75 text-left"
          >
            <PlanImage
              planId={stay.id}
              drawing={OBJECTS.house}
              className="size-8.5 shrink-0"
            />
            <span className="as-typed min-w-0 truncate text-base leading-5 font-extrabold">
              {capitalised(stayPhrase(stay.title))}
            </span>
            {nights > 1 && (
              <span
                className={`shrink-0 text-[0.845rem] leading-[1.125rem] font-semibold ${SKY_SOFT} ${
                  // The name needs the room more.
                  wayBack && index === stays.length - 1 ? "max-md:sr-only" : ""
                }`}
              >
                night {daysBetween(stay.day, day) + 1} of {nights}
              </span>
            )}
          </OpenPlan>
          {index === stays.length - 1 && wayBack}
        </div>
      </div>
    );
  });
}
