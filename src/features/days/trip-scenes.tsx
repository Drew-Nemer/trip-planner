"use client";

import { useSearchParams } from "next/navigation";
import type { ComponentProps, CSSProperties } from "react";
import { useNow } from "@/components/use-now";
import { AddPlanPanel } from "@/features/itinerary/add-plan-panel";
import { AddButton } from "@/features/navigation/add-button";
import { Countdown } from "@/features/navigation/countdown";
import { TitleStrip } from "@/features/navigation/title-strip";
import { keptIn } from "@/features/navigation/trip-place";
import { TripTools } from "@/features/navigation/trip-tools";
import {
  type Days as DaysShown,
  homePlace,
  nearestLevel,
  readDay,
  readDays,
  tripHref,
} from "@/features/navigation/trip-views";
import { TripPath } from "@/features/path/trip-path";
import { formatDays } from "@/lib/dates";
import { Days } from "./days";

type Shared = "trip" | "adding" | "looks" | "nowOnServer";

/**
 * The trip as a path, from close by or as a whole. Both are drawn from what
 * the page already has, so going from one to the other asks nobody anything:
 * it is instant, and works without a connection.
 */
export function TripScenes({
  days,
  path,
  spaceKey,
  menu,
  ...shared
}: {
  days: Pick<ComponentProps<typeof Days>, "travellers" | "timings">;
  path: Pick<ComponentProps<typeof TripPath>, "days" | "places" | "walkers">;
  spaceKey: string;
  menu: ComponentProps<typeof TitleStrip>["menu"];
} & Pick<ComponentProps<typeof Days>, Shared>) {
  const { trip, adding, nowOnServer } = shared;
  const search = useSearchParams();
  const today = useNow(nowOnServer)?.today ?? null;
  const home = homePlace(trip, today, "path");
  const shown = nearestLevel("path", readDays(search.get("days")) ?? home.days);
  const day = readDay(search.get("day"));

  const show = (to: DaysShown) => {
    const place = { look: "path", days: to, day: keptIn(trip.id).day } as const;
    window.history.replaceState(null, "", tripHref(spaceKey, trip.id, place));
  };

  if (shown === 1) {
    return (
      <Days
        {...shared}
        {...days}
        spaceKey={spaceKey}
        menu={menu}
        places={path.places}
        asked={day ?? home.day}
        onZoom={show}
      />
    );
  }
  const openOn = adding.days.find((one) => one === today) ?? adding.days[0];
  const countdown = (
    <Countdown
      start={trip.start_date}
      end={trip.end_date}
      nowOnServer={nowOnServer}
    />
  );
  // The zoom buttons float above the strip of time.
  const lift = days.travellers[0].plans.length > 0 ? "5.25rem" : "0rem";
  return (
    <div className="contents" style={{ "--zoom-lift": lift } as CSSProperties}>
      <TitleStrip
        menu={menu}
        title={trip.name}
        named
        onlyPhone
        below={
          <>
            <span className="as-typed min-w-0 truncate">
              {formatDays(trip.start_date, trip.end_date)}
            </span>
            <span aria-hidden>·</span>
            {countdown}
          </>
        }
        beside={countdown}
        tools={
          <TripTools
            spaceKey={spaceKey}
            tripId={trip.id}
            look="path"
            days="all"
          />
        }
        zoom={{ spaceKey, trip, look: "path", days: "all", onPick: show }}
        add={
          <AddButton adds="Plan" title="Add a plan">
            <AddPlanPanel {...adding} openOn={openOn} />
          </AddButton>
        }
      />
      <TripPath
        {...shared}
        {...path}
        timings={days.timings}
        plans={days.travellers[0].plans}
        outfits={days.travellers[0].links.outfits}
      />
    </div>
  );
}
