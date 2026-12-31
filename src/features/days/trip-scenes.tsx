"use client";

import { useSearchParams } from "next/navigation";
import {
  type ComponentProps,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
} from "react";
import { settleTaps } from "@/components/double-tap";
import { AddAnything } from "@/features/add-plan/add-anything";
import { useSaid } from "@/features/leaving/use-said";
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
import { useAsked } from "@/features/offline/asked-day";
import { TripPath } from "@/features/path/trip-path";
import { type Land, landOn } from "@/features/pictures/lands";
import { SceneryChoice } from "@/features/scenery/scenery-choice";
import { useLands } from "@/features/scenery/use-lands";
import { IDEAS_UP } from "@/features/shelf/tray";
import { formatDays } from "@/lib/dates";
import { routes } from "@/lib/routes";
import { Days } from "./days";
import { FirstPlan } from "./first-plan";
import { lastTakenUp, useTakenUp } from "./use-taken-up";

type Shared = "trip" | "looks" | "nowOnServer";

/**
 * The trip as a path, from close by or as a whole. Both are drawn from what
 * the page already has, so going from one to the other asks nobody anything:
 * it is instant, and works without a connection.
 */
export function TripScenes({
  asked,
  days,
  path,
  spaceKey,
  menu,
  late,
  needing,
  wardrobe,
  next,
  canReadMail,
  ...shared
}: {
  /** What the address said to the server. */
  asked: { days?: string; day?: string };
  days: Pick<ComponentProps<typeof Days>, "travellers" | "timings">;
  path: Pick<ComponentProps<typeof TripPath>, "days" | "walkers"> & {
    places: Land[];
  };
  spaceKey: string;
  menu: ComponentProps<typeof TitleStrip>["menu"];
  late: ComponentProps<typeof Days>["late"];
  needing: ComponentProps<typeof Days>["needing"];
  wardrobe: ComponentProps<typeof Days>["wardrobe"];
  /** What to do next with this trip, for over the whole path. */
  next: ReactNode;
  /** Whether "Check my Gmail" is set up. */
  canReadMail: boolean;
} & Pick<ComponentProps<typeof Days>, Shared>) {
  const { trip, nowOnServer } = shared;
  const daysAsked = useAsked("days", asked.days);
  const dayAsked = useAsked("day", asked.day);
  const inAddress = useSearchParams().get("day") ?? undefined;
  const today = useTakenUp(nowOnServer);
  const home = homePlace(trip, today, "path");
  const shown = nearestLevel("path", readDays(daysAsked) ?? home.days);
  const day = readDay(dayAsked);
  // Today needs no date in the address. With one, a page left open overnight
  // or loaded again in the morning would stay on the day before.
  const goTo = useCallback(
    (days: DaysShown, day: string | undefined) => {
      const href = tripHref(spaceKey, trip.id, {
        look: "path",
        days,
        day: day === lastTakenUp() ? undefined : day,
      });
      if (`${location.pathname}${location.search}` === href) return;
      window.history.replaceState(null, "", href);
    },
    [spaceKey, trip.id],
  );
  useEffect(() => {
    if (inAddress === today) goTo(shown, inAddress);
  }, [goTo, shown, inAddress, today]);

  const [lands, pickScenery] = useLands(spaceKey, trip.id, path.places);

  const show = (to: DaysShown) => goTo(to, keptIn(trip.id).day);

  // With what was said on this phone since the page was read.
  const said = useSaid({
    spaceKey,
    tripId: trip.id,
    readAt: needing.readAt,
    said: needing.said,
  });
  const needingNow = useMemo(() => ({ ...needing, said }), [needing, said]);

  const empty = days.travellers.every(({ plans }) => plans.length === 0);

  if (shown === 1 && !empty) {
    return (
      <Days
        {...shared}
        {...days}
        spaceKey={spaceKey}
        menu={menu}
        late={late}
        needing={needingNow}
        wardrobe={wardrobe}
        places={lands}
        onScenery={pickScenery}
        asked={day ?? home.day}
        knowsAsked={dayAsked === inAddress}
        onZoom={show}
        onRest={goTo}
      />
    );
  }
  const countdown = (
    <Countdown
      start={trip.start_date}
      end={trip.end_date}
      nowOnServer={nowOnServer}
    />
  );
  return (
    <>
      <TitleStrip
        menu={menu}
        title={trip.name}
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
          >
            <SceneryChoice
              lands={lands}
              at={() =>
                lands.indexOf(landOn(lands, keptIn(trip.id).day ?? today))
              }
              onPick={pickScenery}
            />
          </TripTools>
        }
        zoom={
          empty
            ? undefined
            : { spaceKey, trip, look: "path", days: "all", onPick: show }
        }
        add={<AddAnything page="trip" />}
      />
      {empty ? (
        <FirstPlan
          who={days.travellers[0]}
          looks={shared.looks}
          scene={lands[0].scene}
          from={trip.start_date}
          until={trip.end_date}
          gmailFor={canReadMail ? { spaceKey, tripId: trip.id } : null}
          ideas={menu.ideas}
          ideasHref={`${routes.trip(spaceKey, trip.id)}${IDEAS_UP}`}
        />
      ) : (
        <>
          {next}
          <TripPath
            {...shared}
            {...path}
            asked={day}
            places={lands}
            timings={days.timings}
            plans={days.travellers[0].plans}
            said={said}
            onDay={(to) => {
              // The suitcase of the day comes up under the finger.
              settleTaps();
              goTo(1, to);
            }}
          />
        </>
      )}
    </>
  );
}
