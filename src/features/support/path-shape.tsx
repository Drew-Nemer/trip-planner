"use client";

import { usePathname, useSearchParams } from "next/navigation";
import type { CSSProperties } from "react";
import { type Now, useNow } from "@/components/use-now";
import { DayPath, drawPath, PATH_HEIGHT } from "@/features/days/day-path";
import rowStyles from "@/features/days/day-row.module.css";
import styles from "@/features/days/days.module.css";
import {
  DAY,
  pathThrough,
  type Spot,
  shapeOf,
  shareDown,
  TALL,
} from "@/features/days/land";
import { GROUND_OF } from "@/features/days/places";
import { stampOf } from "@/features/itinerary/over";
import { homePlace, readDays } from "@/features/navigation/trip-views";
import cafe from "@/features/pictures/buildings/cafe.webp";
import house from "@/features/pictures/buildings/house.webp";
import viewpoint from "@/features/pictures/buildings/viewpoint.webp";
import { lightAt, sceneFiles } from "@/features/pictures/scene-files";
import type { Scene } from "@/features/pictures/scenery";
import { SceneryPicture } from "@/features/pictures/scenery-picture";
import { type Seen, useSeenTrip } from "./seen-trip";

/**
 * The road as it usually runs, as shares of the screen: from the left to the
 * right, and again on the row below it. A phone has a row for each day.
 */
const ROADS = [
  { className: "stroke-16 md:hidden", d: "M-5 42H105" },
  { className: "stroke-18 md:hidden", d: "M-5 63H105" },
  { className: "stroke-22 max-md:hidden", d: "M-5 52H105" },
  { className: "stroke-24 max-md:hidden", d: "M-5 79H105" },
];

/** What usually stands along it, with its doorstep on the road. */
const PLACES = [
  { of: cafe, className: "bottom-[59%] left-[40%] w-17 md:hidden" },
  { of: viewpoint, className: "bottom-[59%] left-[72%] w-14 md:hidden" },
  { of: house, className: "bottom-[38%] left-[34%] w-17 md:hidden" },
  { of: cafe, className: "bottom-[38%] left-[70%] w-18 md:hidden" },
  { of: cafe, className: "bottom-[49%] left-[22%] w-25 max-md:hidden" },
  { of: house, className: "bottom-[49%] left-[44%] w-23 max-md:hidden" },
  { of: viewpoint, className: "bottom-[49%] left-[66%] w-21 max-md:hidden" },
  { of: house, className: "bottom-[22%] left-[16%] w-25 max-md:hidden" },
  { of: viewpoint, className: "bottom-[22%] left-[38%] w-23 max-md:hidden" },
  { of: cafe, className: "bottom-[22%] left-[60%] w-27 max-md:hidden" },
];

/** The whole trip: the white shapes of the road and the places along it. */
function WholePath({ scene }: { scene: Scene | undefined }) {
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden">
      {scene && (
        <SceneryPicture
          scene={scene}
          className="scene-arrives absolute inset-0 size-full"
        />
      )}
      {/* White on snow needs an edge. */}
      <div className="absolute inset-0 drop-shadow-[0_2px_4px_rgb(40_60_90/0.22)]">
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full fill-none stroke-white/80"
        >
          {ROADS.map(({ d, className }) => (
            <path
              key={d}
              d={d}
              vectorEffect="non-scaling-stroke"
              className={className}
            />
          ))}
        </svg>
        {PLACES.map(({ of, className }) => (
          <div
            key={className}
            className={`absolute bg-white/80 ${className}`}
            style={{
              aspectRatio: `${of.width} / ${of.height}`,
              mask: `url(${of.src}) center / contain no-repeat`,
            }}
          />
        ))}
      </div>
    </div>
  );
}

/** A day as most are: one plan it is about, and two more after it. */
const USUAL = { before: 0, heading: true, after: 2, over: false };
/** A computer shows three days, a phone the first of them. */
const DAYS = ["one", "two", "three"];

/**
 * The path one day at a time: its road, and white shapes where the plans are,
 * along it on a computer and in a row at the foot of a phone.
 */
function DayByDay({ scene, now }: { scene?: Scene; now: Now | null }) {
  const { shore, edge } = GROUND_OF[scene ?? "snowy-mountains"];
  const shape = shapeOf(USUAL, shore);
  const roads = drawPath(
    pathThrough(
      DAYS.map(() => shape),
      DAYS.map(() => shore),
    ),
    DAYS.length,
  );
  const spots = [...(shape.own ? [shape.own] : []), ...shape.after];
  return (
    <div aria-hidden className={styles.screen}>
      <div
        className={styles.world}
        style={{ "--count": DAYS.length, "--opens-on": 0 } as CSSProperties}
      >
        {scene && (
          // biome-ignore lint/performance/noImgElement: a drawing that ships with the app, at the one size it is needed
          <img
            src={
              sceneFiles(scene, now ? lightAt(stampOf(now).slice(11)) : "day")
                .computer
            }
            alt=""
            draggable={false}
            className={`${styles.backdrop} scene-arrives`}
          />
        )}
        <div className={styles.track}>
          {DAYS.map((day, index) => (
            <div key={day} className={styles.day}>
              <div
                className={styles.path}
                style={{ "--drawn": PATH_HEIGHT / TALL } as CSSProperties}
              >
                <DayPath drawn={roads[index]} day={index} edge={edge} />
              </div>
              <div className={styles.heading}>
                <div className="h-8 w-44 rounded-xl bg-white/80" />
                <div className="mt-2 h-4.5 w-28 rounded-lg bg-white/70" />
              </div>
              {spots.map((spot) => (
                <CardShape key={spot.size} spot={spot} />
              ))}
              <div className={`${rowStyles.row} bg-white/80`} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const CardShape = ({ spot: { x, foot, size } }: { spot: Spot }) => (
  <div
    className={styles.place}
    data-size={size}
    style={{ "--x": x / DAY, "--y": shareDown(foot) } as CSSProperties}
  >
    <div
      data-size={size}
      className={`${styles.card} aspect-[0.78] w-(--w) rounded-[0.875rem] bg-white/80 shadow-[0_6px_12px_-4px_rgb(40_60_90/0.3)]`}
    />
  </div>
);

/** Whether the trip opens on one day: what the address says, or the moment. */
function opensOnDay(
  asked: string | null,
  { start_date, end_date }: Partial<Seen>,
  today: string | null,
) {
  const days =
    readDays(asked) ??
    (start_date && end_date
      ? homePlace({ id: "", start_date, end_date }, today, "path").days
      : "all");
  return days === 1;
}

/**
 * The trip as a path on its way, in its own scenery, as last seen here: the
 * whole of it, or a day at a time, whichever it is going to open on.
 */
export function PathShape() {
  const seen = useSeenTrip(usePathname().split("/")[4]);
  const asked = useSearchParams().get("days");
  const now = useNow(null);
  const today = now?.today ?? null;
  if (!opensOnDay(asked, seen ?? {}, today)) {
    return <WholePath scene={seen?.scene} />;
  }
  const onTrip =
    seen?.start_date &&
    seen.end_date &&
    today &&
    seen.start_date <= today &&
    today <= seen.end_date;
  return <DayByDay scene={seen?.scene} now={onTrip ? now : null} />;
}
