import { Navigation } from "lucide-react";
import Image from "next/image";
import type { ReactNode } from "react";
import { stayPhrase } from "@/features/itinerary/days";
import { directionsLink } from "@/features/itinerary/maps";
import { PlanImage } from "@/features/photos/own-photos";
import { placeToSleep } from "@/features/pictures/place-to-sleep";
import { OpenPlan } from "@/features/plan-panel/panel-host";
import { TRAVEL_MODES } from "@/features/travel/modes";
import { formatDrive } from "@/features/travel/timing";
import type { DayEnds } from "@/features/travel/ways";
import type { Activity } from "@/lib/database.types";
import { daysBetween } from "@/lib/dates";
import { ROW_COLUMNS, SKY_SOFT } from "./row-style";

const capitalised = (text: string) => text[0].toUpperCase() + text.slice(1);

/**
 * Where they sleep tonight, on the snow in front of the mountains, and how
 * far that is from the last plan. The trip's last day ends at home.
 */
export function Tonight({
  stays,
  ends,
  today,
}: {
  stays: Activity[];
  ends: DayEnds;
  /** Today where the traveller is, when that is known. */
  today: string | null;
}) {
  const { day, end } = ends;
  const over = today !== null && day < today;
  const night = !over
    ? "Tonight"
    : daysBetween(day, today) === 1
      ? "Last night"
      : "That night";
  const way = !over && <WayThere ends={ends} today={today} />;
  if (stays.length === 0 && end?.kind === "home") {
    return (
      <Row night={night}>
        <span className="flex min-h-11 min-w-0 flex-1 items-center gap-3 pl-2.75">
          <Image
            src={placeToSleep({ title: "Home" })}
            alt=""
            unoptimized
            className="size-8.5 shrink-0 object-contain"
          />
          <span className="text-base leading-5 font-extrabold">Home</span>
        </span>
        {way}
      </Row>
    );
  }
  return stays.map((stay, index) => {
    const nights = stay.end_day ? daysBetween(stay.day, stay.end_day) : 0;
    const goes = stay.id === end?.planId && ends.last !== null && way;
    return (
      <Row key={stay.id} night={night} again={index > 0}>
        <OpenPlan
          id={stay.id}
          night={day}
          className="press flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 pl-2.75 text-left"
        >
          <PlanImage
            planId={stay.id}
            drawing={placeToSleep(stay)}
            className="size-8.5 shrink-0"
          />
          <span className="as-typed line-clamp-2 min-w-0 text-base leading-5 font-extrabold">
            {capitalised(stayPhrase(stay.title))}
          </span>
          {nights > 1 && (
            <span
              className={`shrink-0 text-[0.845rem] leading-[1.125rem] font-semibold ${SKY_SOFT} ${
                // The name needs the room more.
                goes ? "max-md:sr-only" : ""
              }`}
            >
              night {daysBetween(stay.day, day) + 1} of {nights}
            </span>
          )}
        </OpenPlan>
        {goes}
      </Row>
    );
  });
}

function Row({
  night,
  again = false,
  children,
}: {
  night: string;
  /** Another bed for the same night, which is only said once. */
  again?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`${ROW_COLUMNS} items-center`}>
      {/* On the snow white alone is hard to read, so it has night behind. */}
      <span
        className={`-mr-1 w-min justify-self-end rounded-lg bg-[#24255c]/72 px-1 text-right text-[0.78rem] leading-5 font-extrabold text-white ${again ? "sr-only" : ""}`}
      >
        {night}
      </span>
      <div className="col-start-2 flex min-w-0 items-center gap-2 rounded-2xl border border-white/85 bg-white/86 py-1 pr-2 text-[#111114] shadow-[inset_0_1px_0_rgb(255_255_255/0.9),0_14px_30px_-18px_rgb(34_58_74/0.55)] backdrop-blur-[18px] backdrop-saturate-150">
        {children}
      </div>
    </div>
  );
}

/** How far it is from the last plan. A tap opens the way there in Maps. */
function WayThere({ ends, today }: { ends: DayEnds; today: string | null }) {
  const { day, end, last } = ends;
  if (!end || !last) return null;
  const { icon, by } = TRAVEL_MODES[last.mode];
  const time = last.minutes === null ? null : formatDrive(last.minutes);
  // How long it takes is not known, so neither is whether anyone walks it.
  const Icon = time ? icon : Navigation;
  return (
    <a
      // On the day itself they set off from wherever they are.
      href={
        day === today && end.findOnMap
          ? directionsLink(null, end.findOnMap, last.mode)
          : last.directions
      }
      target="_blank"
      rel="noreferrer"
      data-tour="plan-back"
      aria-label={`${time ? `${time} ${by}. ` : ""}Directions to ${end.name}`}
      className="press flex min-h-11 shrink-0 items-center"
    >
      <span className="flex h-8 items-center gap-1.5 rounded-[0.625rem] bg-[#302c7c]/9 px-2.5 text-[0.8125rem] font-bold text-[#302c7c]">
        <Icon className="size-4" strokeWidth={2.2} aria-hidden />
        {time ?? "Directions"}
      </span>
    </a>
  );
}
