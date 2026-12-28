import Image from "next/image";
import { stayPhrase } from "@/features/itinerary/days";
import { OBJECTS } from "@/features/pictures/set";
import { OpenPlan } from "@/features/plan-panel/panel-host";
import type { Activity } from "@/lib/database.types";
import { daysBetween } from "@/lib/dates";
import { ROW_COLUMNS, SKY_SOFT } from "./row-style";

const capitalised = (text: string) => text[0].toUpperCase() + text.slice(1);

/** Where they sleep tonight, on the snow in front of the mountains. */
export function Tonight({ stays, day }: { stays: Activity[]; day: string }) {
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
        <OpenPlan
          id={stay.id}
          className="press col-start-2 flex min-h-11 min-w-0 cursor-pointer items-center gap-3 rounded-2xl border border-white/85 bg-white/86 py-1 pr-3 pl-2.75 text-left text-[#111114] shadow-[inset_0_1px_0_rgb(255_255_255/0.9),0_14px_30px_-18px_rgb(34_58_74/0.55)] backdrop-blur-[18px] backdrop-saturate-150"
        >
          <Image
            src={OBJECTS.house}
            alt=""
            unoptimized
            className="size-8.5 shrink-0 object-contain"
          />
          <span className="as-typed min-w-0 truncate text-base leading-5 font-extrabold">
            {capitalised(stayPhrase(stay.title))}
          </span>
          {nights > 1 && (
            <span
              className={`as-typed shrink-0 text-sm font-semibold ${SKY_SOFT}`}
            >
              night {daysBetween(stay.day, day) + 1} of {nights}
            </span>
          )}
        </OpenPlan>
      </div>
    );
  });
}
