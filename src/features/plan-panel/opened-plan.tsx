"use client";

import {
  CalendarArrowUp,
  Camera,
  Check,
  Lightbulb,
  MapPin,
  Pencil,
  RedoDot,
  Scan,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import Image from "next/image";
import {
  type ReactNode,
  type RefObject,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { settleTaps } from "@/components/double-tap";
import { Hanger } from "@/components/icons";
import { useNow } from "@/components/use-now";
import { SuggestedPlaceChip } from "@/features/add-plan/plan-chips";
import { PACK_WITHIN } from "@/features/board/stops";
import {
  type RemovedPlan,
  removePlan,
  restorePlan,
} from "@/features/itinerary/actions";
import {
  cameBackAs,
  type PlanChange,
  settle,
} from "@/features/itinerary/change-plan";
import { isReturn, isTimeIn, planKind } from "@/features/itinerary/kinds";
import { partOfDay } from "@/features/itinerary/loose-time";
import { isPlanOver, stampOf } from "@/features/itinerary/over";
import { usePlanRun } from "@/features/itinerary/plan-notice";
import { OutfitFigure } from "@/features/outfits/outfit-figure";
import { ToLook } from "@/features/outfits/to-look";
import { PhotoPicker } from "@/features/photos/photo-picker";
import { usePhoto } from "@/features/photos/use-photo";
import { knownPlaces } from "@/features/places/known";
import { placesOnTrip } from "@/features/places/suggest";
import { placePlan, putBack } from "@/features/shelf/actions";
import { canLeaveItsTime, LooseTimes } from "@/features/shelf/loose-times";
import { whereOf } from "@/features/shelf/place";
import { figureOf } from "@/features/spaces/avatar";
import { StayProfile } from "@/features/stay/stay-profile";
import { OpenCard } from "@/features/still-open/open-card";
import { type PlanTiming, wayWords } from "@/features/travel/timing";
import { WhoGoes } from "@/features/who-goes/faces";
import { wornAt } from "@/features/who-goes/who-goes";
import { stampAt } from "@/lib/clock";
import type { Activity } from "@/lib/database.types";
import {
  daysBetween,
  formatDays,
  formatMonthDay,
  formatWeekday,
} from "@/lib/dates";
import { routes } from "@/lib/routes";
import { Clothes } from "./clothes";
import { PhoneRow, WebRow } from "./contact-rows";
import {
  BookingPart,
  EditSide,
  GettingPart,
  NamePart,
  NotePart,
  OwnPicture,
  PartHead,
  PicturePart,
  PlanName,
  WhoPart,
} from "./edit-side";
import { LooksPart } from "./looks-part";
import { NoteText } from "./note-text";
import { EditRow, Go, inTwoLines, Pen, WIDE, WideButton } from "./parts";
import { PeopleIn } from "./people-in";
import { PlacePart } from "./place-part";
import { placedBeside, placelessOf } from "./placeless";
import { hasMap, linkThere, PlanMap } from "./plan-map";
import { CORNER, CORNER_GLASS, type MenuChoice, PlanMenu } from "./plan-menu";
import { PlanTicket, ticketWords } from "./plan-ticket";
import { ProblemLine } from "./problem-line";
import { PlanScene } from "./scene";
import { type Slide, Slides } from "./slides";
import { inFront, standing } from "./standing";
import { saidTimes, TimesLine } from "./times-line";
import { howFar, planObject, trackFor } from "./track";
import type { OpenablePlan, PanelView, TripFacts } from "./types";
import { EditsProvider, typedIn, usePlanEdits } from "./use-plan-edits";
import { WayBackLine } from "./way-back-line";
import { WhenView } from "./when-view";

/** Something that happens somewhere, so a missing place is worth a line. */
const HAPPENS_SOMEWHERE = /^(food|activity|photo|lodging)$/;

/** What the panel asks of the plan in it. */
export type LeavePlan = {
  /** Before it closes. False when something could not be saved. */
  leave: () => Promise<boolean>;
  /** One step back, as Done goes. True once that closed it. */
  back: () => Promise<boolean>;
};

/**
 * One plan, opened. Its front says what it is and when, and a tap on either
 * changes it; "Edit" turns to its other side with all the rest, one thing at a
 * time, and nothing there needs saving. What is worn is behind "Outfit" and
 * nowhere else, so nobody lands among the clothes who meant the plan.
 */
export function OpenedPlan({
  plan,
  activities,
  trip,
  startsOn,
  night,
  leaving,
  onClose,
}: {
  plan: OpenablePlan;
  /** Every plan of the trip. */
  activities: Activity[];
  trip: TripFacts;
  startsOn: PanelView;
  /** The night a stay was opened for. */
  night: string | null;
  /** Filled in with how to close it, and how to go back in it. */
  leaving: RefObject<LeavePlan | null>;
  /** False when it had to stay open. */
  onClose: () => Promise<boolean>;
}) {
  const { id, day, category } = plan.activity;
  const places = useMemo(
    () =>
      knownPlaces(activities, day, trip.home, id).filter(
        // A stay is itself where they stay.
        ({ kind }) => category !== "lodging" || kind === "used",
      ),
    [activities, day, trip.home, id, category],
  );
  const { shown, edits, flush, finish, act, forget } = usePlanEdits(
    plan.activity,
    activities,
    trip,
    places,
  );
  // The views gone through, so that Done goes back one step.
  const [path, setPath] = useState<PanelView[]>([startsOn]);
  const view = path[path.length - 1];
  const editsHere = useMemo(
    () => ({ ...edits, here: typedIn(id, view) }),
    [edits, id, view],
  );
  const card = useRef<HTMLDivElement>(null);
  const photo = usePhoto(trip.spaceKey, shown.id, plan.photo);
  const picker = useRef<HTMLInputElement>(null);
  const current = { ...plan, activity: shown };

  // Whoever reads the page aloud, or uses it by keyboard, starts at the name.
  // biome-ignore lint/correctness/useExhaustiveDependencies: again for each view
  useEffect(() => {
    // The other side has its buttons where this one had others.
    settleTaps();
    const field = card.current?.contains(document.activeElement);
    const typing = field && document.activeElement?.matches("input, textarea");
    if (!typing) {
      card.current
        ?.querySelector<HTMLElement>("#opened-plan")
        ?.focus({ preventScroll: true });
    }
    card.current?.closest("dialog")?.scrollTo({ top: 0 });
  }, [view]);

  const open = (next: PanelView) => {
    forget();
    setPath((before) => [...before, next]);
  };
  const back = async () => {
    if (!(await flush())) return false;
    const to = path.slice(0, -1);
    if (to.length === 0) return onClose();
    forget();
    if (to[to.length - 1] === "plan") finish();
    setPath(to);
    return false;
  };
  useImperativeHandle(leaving, () => ({
    leave: async () => {
      if (!(await flush())) return false;
      finish();
      return true;
    },
    back,
  }));

  let side: ReactNode;
  if (view === "plan") {
    side = (
      <Front
        plan={current}
        activities={activities}
        trip={trip}
        photo={photo.shown}
        night={night}
        act={act}
        onView={open}
        onPhoto={() => picker.current?.click()}
        onClose={onClose}
      />
    );
  } else if (view === "edit") {
    side = (
      <EditSide
        plan={current}
        activity={shown}
        trip={trip}
        places={places}
        photo={photo}
        onView={open}
        onDone={back}
      />
    );
  } else if (view === "reschedule") {
    side = (
      <Reschedule
        plan={shown}
        trip={trip}
        onPick={edits.change}
        onDone={back}
      />
    );
  } else {
    side = (
      <div className="relative px-4 pt-4 pb-4.5">
        <PartHead title={shown.title} onDone={back} />
        <div className="mt-3">
          {(view === "when" || view === "checkout") && (
            <WhenView
              plan={shown}
              days={trip.days}
              trip={trip}
              // The day's "+ Time" beside a check-out opens straight here.
              startsOnEnd={
                view === "checkout" || (startsOn === "when" && !shown.end_time)
              }
              onChange={edits.change}
              leaves={shown.category === "travel" ? null : plan.timing?.leaveBy}
              onLeaves={() => open("getting")}
              loose={
                <LooseTimes
                  plan={shown}
                  spaceKey={trip.spaceKey}
                  day={shown.day}
                  onDone={back}
                />
              }
            />
          )}
          {view === "name" && <NamePart activity={shown} onDone={back} />}
          {view === "note" && <NotePart activity={shown} />}
          {view === "place" && (
            <PlacePart
              plan={current}
              activity={shown}
              trip={trip}
              plans={activities}
              places={places}
              onPicked={back}
            />
          )}
          {view === "getting" && (
            <GettingPart plan={current} activity={shown} trip={trip} />
          )}
          {view === "booking" && <BookingPart activity={shown} trip={trip} />}
          {view === "who" && (
            <WhoPart plan={plan} activity={shown} trip={trip} />
          )}
          {view === "picture" && <PicturePart activity={shown} photo={photo} />}
          {view === "outfits" && (
            <LooksPart activity={shown} worn={plan.worn} trip={trip} />
          )}
        </div>
      </div>
    );
  }

  return (
    <EditsProvider value={editsHere}>
      <div
        ref={card}
        // Turns over between its two sides, and stays still within one.
        key={view === "plan" ? "front" : "back"}
        className={path.length > 1 || view !== startsOn ? "plan-turn" : ""}
      >
        {side}
        {view === "plan" && (
          <>
            <PhotoPicker ref={picker} own={photo} />
            {photo.problem && (
              <p
                role="alert"
                className="px-4 pb-4 text-[15px] font-bold text-[#b3270f]"
              >
                {photo.problem}
              </p>
            )}
          </>
        )}
        {edits.problem && (
          <p
            role="alert"
            className="px-4 pb-4 text-[15px] font-bold text-[#b3270f]"
          >
            {edits.problem}
          </p>
        )}
      </div>
    </EditsProvider>
  );
}

/** "19 miles, 35 min by shuttle from Pine Lodge". */
function howFarTo(timing: PlanTiming): string | null {
  const words = wayWords({ ...timing, minutes: timing.travelMinutes });
  if (!words) return null;
  const from = timing.fromId ? ` from ${timing.from}` : "";
  return `${words[0].toUpperCase()}${words.slice(1)}${from}`;
}

function Front({
  plan,
  activities,
  trip,
  photo,
  night,
  act,
  onView,
  onPhoto,
  onClose,
}: {
  plan: OpenablePlan;
  activities: Activity[];
  trip: TripFacts;
  photo: string | null;
  night: string | null;
  act: (words: string, change: PlanChange) => void;
  onView: (view: PanelView) => void;
  /** Opens the phone's photo picker. */
  onPhoto: () => void;
  onClose: () => Promise<boolean>;
}) {
  const { activity, timing, readyAt } = plan;
  const run = usePlanRun();
  const now = useNow(trip.nowOnServer);
  const maybe = activity.status === "idea";
  const skipped = activity.status === "skipped";
  // Whether its time has passed, also for one they didn't go to.
  const past = isPlanOver(
    skipped ? { ...activity, status: "planned" } : activity,
    activities,
    now,
  );
  const over = past && !skipped;
  const settled = past || skipped;

  const isWorn = wornAt(trip.people);
  const worn = standing(
    trip.looks.filter(
      ({ outfit }) => plan.worn.includes(outfit.id) && isWorn(activity, outfit),
    ),
  );
  const [picked, setPicked] = useState<string | null>(null);
  const front = inFront(worn, picked, trip.me);
  const wearer = trip.people.find(
    (person) => person.id === front?.outfit.person_id,
  );
  const slides: Slide[] = [
    ...(photo
      ? [
          {
            key: "photo" as const,
            label: "Your photo",
            content: () => <OwnPicture src={photo} />,
          },
        ]
      : []),
    {
      key: "picture",
      label: "Picture",
      content: () => (
        <>
          <PlanScene
            plan={activity}
            scene={plan.scene}
            withRoom={worn.length > 0}
          />
          <PeopleIn
            looks={worn}
            front={front?.outfit.id ?? null}
            people={trip.people}
            onFront={setPicked}
          />
        </>
      ),
    },
    ...(hasMap(plan)
      ? [
          {
            key: "map" as const,
            label: "Map",
            content: (seen: boolean) => (
              <PlanMap
                plan={plan}
                seen={seen}
                over={settled}
                today={now?.today ?? null}
                night={night}
                tripMode={trip.tripMode}
              />
            ),
          },
        ]
      : []),
  ];

  // Once it has begun, getting there is behind them too.
  const begun =
    now !== null &&
    activity.start_time !== null &&
    stampOf(now) >= stampAt(activity.day, activity.start_time);
  const stops = trackFor(activity, timing, readyAt, settled || begun);
  const along = skipped || maybe ? null : howFar(activity, stops, now);
  const words = ticketWords(activity, settled, now && stampOf(now));
  const isStay = activity.category === "lodging";
  const [place, address] = inTwoLines(activity.location ?? "");
  // What happens where they sleep is nowhere to go, unless it is the way back.
  // Once it is over, its map still says where it was.
  const goesThere =
    !isStay &&
    (activity.location || hasMap(plan)) &&
    (!activity.goes_to || isReturn(activity)) &&
    !(settled && hasMap(plan));
  const showsPlace = Boolean(goesThere && plan.findOnMap);
  const hasContact = !isStay && Boolean(activity.phone || activity.url);
  const far = !settled && !begun && timing ? howFarTo(timing) : null;
  // A stay says so on its own profile, and a plan with no time at all above.
  const open =
    !settled &&
    !isStay &&
    (plan.open?.about === "booking" || activity.start_time)
      ? plan.open
      : null;
  const canReschedule = trip.days.some((day) => !now || day >= now.today);

  const remove = () => {
    onClose();
    let removed: RemovedPlan | undefined;
    run(
      `Deleted ${activity.title}`,
      async () => {
        removed = await removePlan(trip.spaceKey, activity.id);
      },
      async () => {
        if (removed) await restorePlan(trip.spaceKey, removed);
      },
    );
  };
  const toIdeas = () => {
    onClose();
    run(
      `${activity.title} is with your ideas now`,
      () => placePlan(trip.spaceKey, activity.id, { to: "shelf" }),
      () => putBack(trip.spaceKey, activity.trip_id, [whereOf(activity)]),
    );
  };
  const choices: MenuChoice[] = [
    // Before it is over, Edit is a button of its own, and so is another day.
    ...(settled
      ? [{ label: "Edit", icon: Pencil, onChoose: () => onView("edit") }]
      : []),
    {
      label: photo ? "Another photo" : "Add a photo",
      icon: Camera,
      onChoose: onPhoto,
    },
    ...(!settled && !maybe
      ? [
          {
            label: "Make it a maybe",
            icon: Scan,
            onChoose: () => act("Now a maybe", { status: "idea" }),
          },
        ]
      : []),
    ...(!settled && canLeaveItsTime(activity)
      ? [
          {
            label: "Take it off this day",
            icon: Lightbulb,
            onChoose: toIdeas,
          },
        ]
      : []),
    { label: "Delete", icon: Trash2, onChoose: remove },
  ];

  const times = (
    <TimesLine
      stops={stops}
      along={along}
      walker={
        front && front.pieces.length > 0 ? (
          <span className="block h-[46px]">
            <OutfitFigure
              pieces={front.pieces}
              label=""
              styling={front.outfit.styling}
              figure={wearer && figureOf(wearer.avatar)}
            />
          </span>
        ) : (
          <Image
            src={planObject(activity)}
            alt=""
            unoptimized
            className="h-10 w-auto max-w-none object-contain"
          />
        )
      }
    />
  );
  const day = formatWeekday(activity.day);
  const part = partOfDay(activity);
  const buttons = !settled && (
    <div className="mt-2.5 flex gap-2.5">
      <WideButton icon={Pencil} onClick={() => onView("edit")}>
        Edit
      </WideButton>
      {/* Nobody dresses for having slept, or for a check-out. */}
      {(worn.length > 0 || planKind(activity).outfit !== "never") && (
        <ToLook
          plan={activity}
          worn={front ? [front.outfit.id] : plan.worn}
          replace
          label={
            worn.length > 0
              ? `Change the outfit for ${activity.title}`
              : `Choose an outfit for ${activity.title}`
          }
          className={WIDE}
        >
          <Hanger className="size-[21px] shrink-0" aria-hidden />
          Outfit
        </ToLook>
      )}
    </div>
  );

  return (
    <>
      <Slides slides={slides} pale={skipped}>
        {maybe && (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-1.5 rounded-t-[22px] rounded-b-lg border-2 border-dashed border-white/90"
          />
        )}
        {settled && (
          <span
            role="img"
            aria-label={skipped ? "Skipped" : "Done"}
            className={`absolute top-3.5 left-3 grid size-[42px] place-items-center rounded-[14px] text-white shadow-[0_0_0_2.5px_#fff,0_8px_16px_-6px_rgb(20_40_50/0.5)] ${
              skipped ? "bg-[#6a6a76]" : "bg-[#0f766e]"
            }`}
          >
            {skipped ? (
              <RedoDot className="size-[22px]" strokeWidth={2.3} aria-hidden />
            ) : (
              <Check className="size-6" strokeWidth={3} aria-hidden />
            )}
          </span>
        )}
        <span className="absolute top-3.5 right-3 z-10 flex gap-2">
          <PlanMenu choices={choices} />
          <button
            type="button"
            aria-label="Close"
            className={`${CORNER} ${CORNER_GLASS}`}
            onClick={onClose}
          >
            <X className="size-5" strokeWidth={2.4} aria-hidden />
          </button>
        </span>
      </Slides>
      <div className="px-4 pt-3.5 pb-4.5">
        <div className="flex items-start gap-2">
          <h2
            id="opened-plan"
            tabIndex={-1}
            className="flex min-w-0 flex-1 outline-none"
          >
            {settled ? (
              <PlanName title={activity.title} pale={skipped} />
            ) : (
              <button
                type="button"
                aria-description="Change the name"
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
                onClick={() => onView("name")}
              >
                <PlanName title={activity.title} isTight />
                <Pen />
              </button>
            )}
          </h2>
          <WhoGoes
            plan={activity}
            people={trip.people}
            onOpen={settled ? undefined : () => onView("who")}
            className="-my-1 -mr-1 max-w-1/2 shrink-0"
          />
        </div>
        {isStay ? (
          <StayProfile
            plan={plan}
            trip={trip}
            now={now && stampOf(now)}
            settled={settled}
            act={act}
            onView={onView}
          >
            {buttons}
          </StayProfile>
        ) : settled ? (
          stops.length > 0 ? (
            <div className="mt-2.5">
              <span className="sr-only">
                {day}, {saidTimes(stops)}
              </span>
              {times}
            </div>
          ) : (
            <QuietLine>
              {day}, {part?.toLowerCase() ?? "no time"}
            </QuietLine>
          )
        ) : (
          <button
            type="button"
            aria-label={`${day}, ${stops.length > 0 ? saidTimes(stops) : (part?.toLowerCase() ?? "no time yet")}. Change the day or time`}
            className="press mt-3 block w-full cursor-pointer rounded-[18px] bg-(--under-times) px-3.5 pt-2.5 pb-3 text-left [--under-times:#eeedf6] hover:[--under-times:#e6e4f1]"
            onClick={() => onView("when")}
          >
            <span
              className="flex flex-wrap items-center justify-between gap-x-2.5"
              aria-hidden
            >
              <span className="text-[16.5px] leading-[22px] font-extrabold">
                {activity.end_day
                  ? formatDays(activity.day, activity.end_day)
                  : `${day}, ${formatMonthDay(activity.day)}`}
              </span>
              <span className="text-[14.5px] font-extrabold text-[#302c7c]">
                Change day or time
              </span>
            </span>
            {stops.length > 0 ? (
              <span className="mt-1 block">{times}</span>
            ) : (
              <span
                className="block text-[15px] leading-[21px] font-semibold text-muted-foreground"
                aria-hidden
              >
                {part ?? "No time yet"}
              </span>
            )}
          </button>
        )}
        {!isStay && buttons}
        {!settled && plan.problem && plan.problem.kind !== "not-booked" && (
          <ProblemLine
            key={plan.problem.key}
            planId={activity.id}
            problem={plan.problem}
            trip={trip}
            onView={onView}
          />
        )}
        {!settled && front && (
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
            look={routes.outfit(trip.spaceKey, trip.tripId, front.outfit.id)}
          />
        )}
        {open && (
          <OpenCard
            key={open.key}
            open={open}
            spaceKey={trip.spaceKey}
            tripId={trip.tripId}
            onOpen={() => onView(open.about === "time" ? "when" : "booking")}
          />
        )}
        {!isStay && words && (
          <PlanTicket
            words={words}
            toGet={Boolean(activity.entry) && !activity.entry_ready && !settled}
            onOpen={() => onView("booking")}
            onHave={() => act(`Got ${activity.entry}`, { entry_ready: true })}
          />
        )}
        {/* Only "Directions", "Call" and "Open" leave the app. The rest of
            each row changes what it says. */}
        {(showsPlace || hasContact) && (
          <ul className="mt-1.5">
            {showsPlace && plan.findOnMap && (
              <EditRow
                first
                icon={MapPin}
                // The map also finds a plan that is named after its place.
                title={place || "Found by its name"}
                detail={far ?? address}
                aside={
                  <Go
                    href={linkThere(
                      plan.findOnMap,
                      // On the day itself they set off from wherever they are.
                      activity.day === now?.today
                        ? null
                        : (plan.from?.findOnMap ?? null),
                      activity,
                      trip.tripMode,
                      timing?.travelMinutes,
                    )}
                    label={`Directions to ${activity.title}`}
                  >
                    Directions
                  </Go>
                }
                onOpen={() => onView("place")}
              />
            )}
            {hasContact && (
              <>
                <PhoneRow
                  plan={activity}
                  first={!showsPlace}
                  onOpen={() => onView("booking")}
                />
                <WebRow
                  plan={activity}
                  first={!showsPlace && !activity.phone}
                  onOpen={() => onView("booking")}
                />
              </>
            )}
          </ul>
        )}
        {!isStay &&
          !activity.location &&
          !hasMap(plan) &&
          !settled &&
          HAPPENS_SOMEWHERE.test(activity.category) && (
            <NoPlace
              activity={activity}
              plans={activities}
              onTake={act}
              onOpen={() => onView("place")}
            />
          )}
        {!settled && plan.back && (
          <WayBackLine
            plan={activity}
            back={plan.back}
            isToday={activity.day === now?.today}
          />
        )}
        {!isStay && activity.notes && (
          <NoteText
            text={activity.notes}
            className="mt-3 text-[15px] leading-[21px] font-medium"
            onOpen={() => onView("note")}
          />
        )}
        {/* Nobody reschedules having woken up. */}
        {(settled || maybe) && !isTimeIn(activity) && (
          <div className="mt-3 flex gap-2.5">
            {maybe && !settled && (
              <WideButton
                icon={Check}
                onClick={() =>
                  act("It’s in the plan", { status: cameBackAs(activity) })
                }
              >
                Pick this
              </WideButton>
            )}
            {skipped && (
              <WideButton
                icon={Undo2}
                onClick={() =>
                  act(past ? "Back as it was" : "Back in the plan", {
                    status: cameBackAs(activity),
                  })
                }
              >
                {past ? "I did go" : "Put it back"}
              </WideButton>
            )}
            {over && (
              <WideButton
                icon={RedoDot}
                onClick={() => act("Skipped", { status: "skipped" })}
              >
                Skipped it
              </WideButton>
            )}
            {settled && canReschedule && (
              <WideButton
                icon={CalendarArrowUp}
                onClick={() => onView("reschedule")}
              >
                Reschedule
              </WideButton>
            )}
          </div>
        )}
      </div>
    </>
  );
}

/**
 * A plan without a place, with where it may well be when the trip knows one.
 * The map is only asked once somebody opens the list of places.
 */
function NoPlace({
  activity,
  plans,
  onTake,
  onOpen,
}: {
  activity: Activity;
  plans: Activity[];
  onTake: (words: string, change: PlanChange) => void;
  onOpen: () => void;
}) {
  const [likely] = useMemo(() => {
    const open = placelessOf(activity);
    return open ? placesOnTrip(open, placedBeside(plans, activity.id)) : [];
  }, [activity, plans]);
  if (!likely) return <QuietLine onOpen={onOpen}>No place yet</QuietLine>;
  return (
    <div className="mt-3">
      <SuggestedPlaceChip
        place={likely}
        onTake={() => onTake(`At ${likely.name}`, likely.pick.choice)}
        onOpen={onOpen}
      />
    </div>
  );
}

function QuietLine({
  onOpen,
  children,
}: {
  onOpen?: () => void;
  children: ReactNode;
}) {
  const look =
    "mt-1.5 flex min-h-11 items-center text-[15px] font-semibold text-muted-foreground";
  return onOpen ? (
    <button
      type="button"
      className={`${look} cursor-pointer underline decoration-dotted underline-offset-4`}
      onClick={onOpen}
    >
      {children}
    </button>
  ) : (
    <p className={look}>{children}</p>
  );
}

/**
 * A new day and time for a plan that is behind them or was skipped. Nothing
 * moves until Done, because the first tap is rarely the whole answer.
 */
function Reschedule({
  plan,
  trip,
  onPick,
  onDone,
}: {
  plan: Activity;
  trip: TripFacts;
  onPick: (change: PlanChange) => Promise<boolean>;
  onDone: () => void;
}) {
  const today = useNow(trip.nowOnServer)?.today ?? plan.day;
  const days = trip.days.filter((day) => day >= today);
  const [draft, setDraft] = useState<Activity>(() => ({
    ...plan,
    status:
      plan.status === "skipped" || plan.status === "done"
        ? cameBackAs(plan)
        : plan.status,
    ...(days[0] && plan.day < days[0]
      ? pushed(plan, { day: days[0] }, trip)
      : {}),
  }));
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <div className="relative px-4 pt-4 pb-4.5">
      <PartHead
        title={plan.title}
        onDone={async () => {
          const { day, end_day, start_time, end_time, status } = draft;
          const went = await onPick({
            day,
            end_day,
            start_time,
            end_time,
            status,
          });
          if (went) onDone();
        }}
      />
      <div className="mt-3">
        <WhenView
          plan={draft}
          days={days}
          trip={trip}
          onChange={async (change) => {
            const settled = settle(draft, change, trip);
            setProblem(settled.ok ? null : settled.error);
            if (settled.ok) setDraft((now) => ({ ...now, ...settled.set }));
            return settled.ok;
          }}
        />
        {problem && (
          <p role="alert" className="mt-2 text-[15px] font-bold text-[#b3270f]">
            {problem}
          </p>
        )}
      </div>
    </div>
  );
}

function pushed(plan: Activity, change: PlanChange, trip: TripFacts) {
  const settled = settle(plan, change, trip);
  return settled.ok ? settled.set : {};
}
