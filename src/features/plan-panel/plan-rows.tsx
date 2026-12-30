"use client";

import {
  Banknote,
  Clock,
  LogIn,
  LogOut,
  MapPin,
  StickyNote,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { Hanger } from "@/components/icons";
import type { Now } from "@/components/use-now";
import { PACK_WITHIN } from "@/features/board/stops";
import { money } from "@/features/bookings/opened-facts";
import type { PlanChange } from "@/features/itinerary/change-plan";
import { gotWords } from "@/features/itinerary/in-hand";
import { isReturn, planKind } from "@/features/itinerary/kinds";
import { stampOf } from "@/features/itinerary/over";
import { ToLook } from "@/features/outfits/to-look";
import { OBJECTS } from "@/features/pictures/set";
import type { KnownPlace } from "@/features/places/known";
import { OpenRow } from "@/features/still-open/open-row";
import { type PlanTiming, wayWords } from "@/features/travel/timing";
import { goesTo, saidGoers } from "@/features/who-goes/who-goes";
import type { Activity } from "@/lib/database.types";
import { daysBetween } from "@/lib/dates";
import { routes } from "@/lib/routes";
import { AddRow } from "./add-row";
import { Clothes } from "./clothes";
import { leavePlan } from "./come-back";
import { PhoneRow, WebRow } from "./contact-rows";
import { lookName } from "./look-name";
import { NoPlace } from "./no-place";
import { NoteText } from "./note-text";
import { EditRow, Go, inTwoLines, LINE, ROW, RowFace } from "./parts";
import { hasMap, linkThere } from "./plan-map";
import { ticketWords } from "./ticket-words";
import type { OpenableLook, OpenablePlan, PanelView, TripFacts } from "./types";
import { WayBackLine } from "./way-back-line";
import { knowsTheWay, WayRow } from "./way-row";
import { type RowWords, stayRows } from "./when-row";

/** Something that happens somewhere, so a missing place is worth a line. */
const HAPPENS_SOMEWHERE = /^(food|activity|photo)$/;

/**
 * What is known about a plan, a row for each thing. The row is the button: a
 * tap on "Friday, 7 to 9 PM" changes when it is, and nothing else opens. Only
 * "Directions", "Call" and "Open" leave the app. Whatever isn't known yet
 * waits in the last row, "Add".
 */
export function PlanRows({
  plan,
  activities,
  places,
  trip,
  now,
  when,
  underWay,
  isBehind,
  isLocked,
  hasBegun,
  worn,
  front,
  act,
  onView,
}: {
  plan: OpenablePlan;
  /** Every plan of the trip. */
  activities: Activity[];
  /** The places it can point to, from `knownPlaces`. */
  places: KnownPlace[];
  trip: TripFacts;
  now: Now | null;
  when: RowWords;
  /** Its times on a line, while it is going on. */
  underWay: ReactNode;
  /** It is over, or was skipped. */
  isBehind: boolean;
  /** It is behind them, and nobody asked to change it. */
  isLocked: boolean;
  /** Getting there is behind them too. */
  hasBegun: boolean;
  /** The outfits that are worn for it. */
  worn: OpenableLook[];
  /** The one whose clothes are shown. */
  front: OpenableLook | undefined;
  act: (words: string, change: PlanChange) => void;
  onView: (view: PanelView) => void;
}) {
  const { activity, timing } = plan;
  const isStay = activity.category === "lodging";
  const isToday = activity.day === now?.today;
  const booking = ticketWords(activity, isBehind, now && stampOf(now));
  const isToGet = Boolean(activity.entry) && !activity.entry_ready && !isBehind;
  // A plan with no time at all says so in its first row.
  const open =
    !isBehind && (plan.open?.about === "booking" || activity.start_time)
      ? plan.open
      : null;

  // What happens where they sleep is nowhere to go, unless it is the way back.
  // Once it is over, its map still says where it was.
  const goesThere =
    (activity.location || hasMap(plan)) &&
    (!activity.goes_to || isReturn(activity)) &&
    !(isBehind && hasMap(plan));
  const [place, address] = inTwoLines(activity.location ?? "");
  const known = places.find(
    ({ kind }) => activity.goes_to !== null && kind === activity.goes_to,
  );
  const placeName = known?.name ?? place;
  // Of where they sleep the address is wanted, for a taxi or at the desk.
  const far =
    !isStay && !isBehind && !hasBegun && timing ? howFarTo(timing) : null;
  const directions =
    goesThere && plan.findOnMap
      ? linkThere(
          plan.findOnMap,
          // On the day itself they set off from wherever they are.
          isToday ? null : (plan.from?.findOnMap ?? null),
          activity,
          trip.tripMode,
          timing?.travelMinutes,
        )
      : null;
  const asksWhere =
    !isBehind && !hasMap(plan) && HAPPENS_SOMEWHERE.test(activity.category);

  return (
    <ul className="mt-2">
      {isStay ? (
        <StayDays stay={activity} onView={isLocked ? undefined : onView} />
      ) : (
        <li className="flex items-center">
          {isLocked ? (
            <div className={ROW}>
              <When words={when} underWay={underWay} />
            </div>
          ) : (
            <button
              type="button"
              aria-description="Change the day or time"
              className={`${ROW} cursor-pointer`}
              onClick={() => onView("when")}
            >
              <When words={when} underWay={underWay} opens />
            </button>
          )}
        </li>
      )}
      {!isLocked && (
        <Outfits
          plan={plan}
          trip={trip}
          worn={worn}
          front={front?.outfit.id}
          clothes={
            front &&
            front.pieces.length > 0 && (
              <Clothes
                pieces={front.pieces}
                bags={trip.bags}
                spaceKey={trip.spaceKey}
                tripId={trip.tripId}
                planId={activity.id}
                isUrgent={
                  now !== null &&
                  daysBetween(now.today, trip.start_date) <= PACK_WITHIN
                }
                look={routes.outfit(
                  trip.spaceKey,
                  trip.tripId,
                  front.outfit.id,
                )}
              />
            )
          }
        />
      )}
      {open && (
        <OpenRow
          key={open.key}
          open={open}
          spaceKey={trip.spaceKey}
          tripId={trip.tripId}
          onOpen={() => onView(open.about === "time" ? "when" : "booking")}
        />
      )}
      {booking && (
        <EditRow
          picture={<TicketPicture />}
          title={booking.title}
          detail={isToGet ? "Still to get" : booking.detail}
          isUrgent={isToGet}
          label="Open the booking"
          aside={
            isToGet && (
              <button
                type="button"
                aria-label={`${gotWords(booking.title)}: ${booking.title}`}
                className="press ml-2 h-11 shrink-0 cursor-pointer rounded-[14px] bg-[#302c7c]/8 px-3.5 text-[15px] font-bold text-[#302c7c] hover:bg-[#302c7c]/14"
                onClick={() =>
                  act(`Got ${activity.entry}`, { entry_ready: true })
                }
              >
                {gotWords(booking.title)}
              </button>
            )
          }
          onOpen={() => onView("booking")}
        />
      )}
      {directions ? (
        <EditRow
          icon={MapPin}
          // The map also finds a plan that is named after its place.
          title={place || "Found by its name"}
          detail={far ?? address}
          label="Change the place"
          aside={
            <Go href={directions} label={`Directions to ${activity.title}`}>
              Directions
            </Go>
          }
          onOpen={() => onView("place")}
        />
      ) : placeName ? (
        !isLocked && (
          <EditRow
            icon={MapPin}
            title={placeName}
            detail={known ? known.detail : address}
            label="Change the place"
            onOpen={() => onView("place")}
          />
        )
      ) : (
        asksWhere && (
          <NoPlace
            activity={activity}
            plans={activities}
            onTake={act}
            onOpen={() => onView("place")}
          />
        )
      )}
      {!isBehind && plan.back && (
        <WayBackLine plan={activity} back={plan.back} isToday={isToday} />
      )}
      {!isLocked && knowsTheWay(activity) && (
        <WayRow plan={activity} onOpen={() => onView("getting")} />
      )}
      <PhoneRow plan={activity} onOpen={() => onView("booking")} />
      <WebRow plan={activity} onOpen={() => onView("booking")} />
      {isStay && activity.cost !== null && (
        <EditRow icon={Banknote} title={money(Number(activity.cost))} />
      )}
      {activity.notes && (
        <li className={LINE}>
          <NoteText
            text={activity.notes}
            className="flex min-h-14 items-start gap-[13px] py-3.5 text-[15px] leading-[21px] font-semibold"
            icon={
              <StickyNote
                className="mx-px size-[23px] shrink-0 text-[#302c7c]"
                strokeWidth={2}
                aria-hidden
              />
            }
            onOpen={() => onView("note")}
          />
        </li>
      )}
      {!isLocked && (
        <AddRow
          plan={plan}
          trip={trip}
          hasBooking={booking !== null || open?.about === "booking"}
          hasPlace={Boolean(directions || placeName || asksWhere)}
          hasOutfit={worn.length > 0}
          onView={onView}
        />
      )}
    </ul>
  );
}

/** The day they arrive and the day they leave, each changed by itself. */
function StayDays({
  stay,
  onView,
}: {
  stay: Activity;
  /** Left out where the days can't be changed. */
  onView?: (view: PanelView) => void;
}) {
  const { checkIn, checkOut } = stayRows(stay);
  return (
    <>
      <EditRow
        first
        icon={LogIn}
        {...checkIn}
        label="Change the check-in"
        onOpen={onView && (() => onView("when"))}
      />
      <EditRow
        icon={LogOut}
        {...checkOut}
        label="Change the check-out"
        onOpen={onView && (() => onView("checkout"))}
      />
    </>
  );
}

function When({
  words,
  underWay,
  opens = false,
}: {
  words: RowWords;
  underWay: ReactNode;
  opens?: boolean;
}) {
  if (!underWay) return <RowFace icon={Clock} {...words} opens={opens} />;
  return (
    <span className="min-w-0 flex-1">
      <span className="flex items-center gap-[13px]">
        <RowFace icon={Clock} title={words.title} opens={opens} />
      </span>
      {underWay}
    </span>
  );
}

/** The ticket of a booking, as small as the icons beside it. */
function TicketPicture() {
  return (
    <Image
      src={OBJECTS.outing}
      alt=""
      unoptimized
      className="size-[29px] max-w-none object-contain"
    />
  );
}

/**
 * What is worn: a row for each outfit, which opens that one. Whoever uses the
 * app comes first, and the clothes of the one in front stand right below their
 * own row. Nothing else on an opened plan leads to
 * the clothes, so nobody lands there who meant the plan.
 */
function Outfits({
  plan: { activity, worn: ids },
  trip,
  worn,
  front,
  clothes,
}: {
  plan: OpenablePlan;
  trip: TripFacts;
  worn: OpenableLook[];
  /** The outfit whose clothes are shown. */
  front: string | undefined;
  clothes: ReactNode;
}) {
  const isMine = ({ outfit }: OpenableLook) =>
    Number(trip.me !== null && outfit.person_id === trip.me);
  // One nobody named and with nothing on was only started.
  const outfits = worn
    .filter(
      ({ outfit, pieces }) => pieces.length > 0 || outfit.own_name !== null,
    )
    .toSorted((a, b) => isMine(b) - isMine(a));
  if (outfits.length === 0) {
    // Nobody dresses for having slept, or for a check-out.
    if (planKind(activity).outfit === "never") return null;
    const said = saidGoers(trip.people)(activity);
    const goers = trip.people.filter(({ id }) => goesTo(said, id));
    return (
      <li className={LINE}>
        <ToLook
          plan={activity}
          worn={ids}
          replace
          label={`No outfit yet: choose one for ${activity.title}`}
          className={`${ROW} cursor-pointer`}
        >
          <RowFace
            icon={Hanger}
            title="No outfit yet"
            detail={
              trip.people.length > 1 &&
              `For ${goers.map(({ name }) => name).join(" and ")}`
            }
            opens
          />
        </ToLook>
      </li>
    );
  }
  return (
    <>
      {outfits.map(({ outfit, pieces }) => {
        const name = lookName(outfit, activity);
        const wearer =
          trip.people.length > 1 &&
          trip.people.find(({ id }) => id === outfit.person_id);
        const detail = [
          wearer ? `Outfit for ${wearer.name}` : name !== "Outfit" && "Outfit",
          pieces.length === 0 && "no clothes yet",
        ]
          .filter(Boolean)
          .join(", ");
        return (
          <Fragment key={outfit.id}>
            <li className={LINE}>
              {/* In place of the opened plan, so that Back lands on the page. */}
              <Link
                href={routes.outfit(trip.spaceKey, trip.tripId, outfit.id)}
                replace
                onNavigate={() => leavePlan(activity.id)}
                aria-label={`Change the outfit for ${activity.title}: ${name}`}
                className={ROW}
              >
                <RowFace icon={Hanger} title={name} detail={detail} opens />
              </Link>
            </li>
            {clothes && outfit.id === front && (
              <li className="pb-3.5">{clothes}</li>
            )}
          </Fragment>
        );
      })}
    </>
  );
}

/** "19 miles, 35 min by shuttle from Pine Lodge". */
function howFarTo(timing: PlanTiming): string | null {
  const words = wayWords({ ...timing, minutes: timing.travelMinutes });
  if (!words) return null;
  const from = timing.fromId ? ` from ${timing.from}` : "";
  return `${words[0].toUpperCase()}${words.slice(1)}${from}`;
}
