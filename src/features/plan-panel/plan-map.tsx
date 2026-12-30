"use client";

import { Route } from "lucide-react";
import Image from "next/image";
import { useCallback, useState } from "react";
import { stayName } from "@/features/itinerary/days";
import { directionsLink, mapLink } from "@/features/itinerary/maps";
import { onMap, reachedBy } from "@/features/travel/spare";
import { formatDrive } from "@/features/travel/timing";
import type { Activity, TravelMode } from "@/lib/database.types";
import { layMap, type Point } from "./tiles";
import { planObject } from "./track";
import type { OpenablePlan } from "./types";

type Placed = Activity & { lat: number; lon: number };

const isPlaced = (plan: Activity | undefined): plan is Placed =>
  plan?.lat != null && plan.lon != null;

/** Whether there is a place to show on a map. */
export const hasMap = (plan: OpenablePlan) => isPlaced(plan.activity);

/** The way to a plan, opened in a maps app. */
export const linkThere = (
  to: string,
  from: string | null,
  plan: Activity,
  tripMode: TravelMode,
  minutes: number | null | undefined,
) =>
  directionsLink(
    from,
    to,
    // Walking is only doubted where nobody picked it for this plan.
    plan.travel_mode === "walk"
      ? "walk"
      : onMap(reachedBy(plan, tripMode), minutes),
  );

const shortName = (plan: Activity) =>
  plan.category === "lodging" ? stayName(plan.title) : plan.title;

/** Close by, the two pictures would lie on top of each other. */
const same = (one: Point, other: Point) =>
  Math.abs(one.lat - other.lat) < 0.0008 &&
  Math.abs(one.lon - other.lon) < 0.0008;

/**
 * Where a plan is, and where they come from, on OpenStreetMap's own map.
 * Tapping it opens the way there in a maps app. Nothing is fetched until the
 * map is swiped to, and its credit stays in view.
 */
export function PlanMap({
  plan,
  seen,
  over,
  today,
  night,
  tripMode,
}: {
  plan: OpenablePlan;
  /** False until it has been swiped to. */
  seen: boolean;
  /** Getting there on time is of no use any more. */
  over: boolean;
  /** The day that is on now, when they set off from wherever they are. */
  today: string | null;
  /** The night a stay was opened for, when it isn't the first one there. */
  night: string | null;
  /** How they usually get around. */
  tripMode: TravelMode;
}) {
  const [box, setBox] = useState<{ width: number; height: number } | null>(
    null,
  );
  const measure = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    const watch = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setBox({ width: Math.round(width), height: Math.round(height) });
    });
    watch.observe(node);
    return () => watch.disconnect();
  }, []);

  const { activity, findOnMap, timing } = plan;
  if (!isPlaced(activity)) return null;
  // Opened from a list of bookings, a stay means the night it is now.
  const day = night ?? (today && plan.nights[today] ? today : activity.day);
  const back = plan.nights[day];
  const from = back ? back.from : plan.from;
  const takes = back ? back.minutes : timing?.travelMinutes;
  const start =
    from && isPlaced(from.plan) && !same(from.plan, activity)
      ? from.plan
      : null;
  const ends: Placed[] = start ? [start, activity] : [activity];
  const map =
    seen && box
      ? layMap(ends, box, { x: 76, top: 70, bottom: 58 })
      : { tiles: [], spots: [] };

  const to = findOnMap ?? `${activity.lat},${activity.lon}`;
  const way = over
    ? mapLink(to)
    : linkThere(
        to,
        day === today ? null : (from?.findOnMap ?? null),
        activity,
        tripMode,
        takes,
      );
  const minutes = takes ? `, ${formatDrive(takes)}` : "";
  return (
    <div ref={measure} className="absolute inset-0 bg-[#f3efe7]">
      {/* Only its own address goes along, which names the app and no trip.
          The rest of the site sends none, and the map's server asks for it. */}
      {map.tiles.map(({ src, left, top }) => (
        // biome-ignore lint/performance/noImgElement: a map square is drawn at its own size, straight from the map's server
        <img
          key={src}
          src={src}
          alt=""
          width={256}
          height={256}
          draggable={false}
          referrerPolicy="origin"
          className="absolute max-w-none saturate-[0.85]"
          style={{ left, top }}
        />
      ))}
      {map.spots.length === 2 && (
        <svg className="absolute inset-0 h-full w-full" aria-hidden="true">
          <line
            x1={map.spots[0].left}
            y1={map.spots[0].top}
            x2={map.spots[1].left}
            y2={map.spots[1].top}
            stroke="#302c7c"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray="1 11"
          />
        </svg>
      )}
      {map.spots.map((spot, index) => (
        <span
          key={ends[index].id}
          className="absolute flex w-36 -translate-x-1/2 -translate-y-[70%] flex-col items-center"
          style={spot}
        >
          <Image
            src={planObject(ends[index])}
            alt=""
            unoptimized
            className="size-12 object-contain drop-shadow-[0_4px_4px_rgb(40_40_60/0.35)]"
          />
          <span className="as-typed line-clamp-2 text-center text-[13px] leading-4 font-extrabold text-[#111114] [paint-order:stroke] [-webkit-text-stroke:3.5px_#f3efe7]">
            {shortName(ends[index])}
          </span>
        </span>
      ))}
      {/* Only this leaves the app: a tap on the map itself, or the end of a
          swipe, must not. */}
      <a
        href={way}
        target="_blank"
        rel="noreferrer"
        aria-label={`${over ? "Open the map at" : "Directions to"} ${shortName(activity)}${over ? "" : minutes}`}
        className="absolute bottom-0 left-0 p-3"
      >
        <span className="flex h-[38px] items-center gap-1.75 rounded-[13px] bg-[#111114] pr-3.5 pl-2.75 text-sm font-extrabold text-white">
          <Route className="size-[18px]" strokeWidth={2.2} aria-hidden />
          {over ? "Open in Maps" : `Directions${minutes}`}
        </span>
      </a>
      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
        className="absolute right-0 bottom-0 rounded-tl-md bg-white/80 px-1.5 text-[10.5px] leading-[18px] text-[#33333c] hover:underline"
      >
        © OpenStreetMap contributors
      </a>
    </div>
  );
}
