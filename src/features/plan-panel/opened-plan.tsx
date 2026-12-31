"use client";

import {
  CalendarArrowUp,
  Camera,
  Check,
  Lightbulb,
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
import { useNow } from "@/components/use-now";
import {
  type RemovedPlan,
  removePlan,
  restorePlan,
} from "@/features/itinerary/actions";
import { putBackPlans } from "@/features/itinerary/change-actions";
import {
  cameBackAs,
  type PlanBefore,
  type PlanChange,
  settle,
} from "@/features/itinerary/change-plan";
import { isTimeIn } from "@/features/itinerary/kinds";
import { isPlanOver, stampOf } from "@/features/itinerary/over";
import { usePlanRun } from "@/features/itinerary/plan-notice";
import { OutfitFigure } from "@/features/outfits/outfit-figure";
import { PhotoPicker } from "@/features/photos/photo-picker";
import { usePhoto } from "@/features/photos/use-photo";
import { type KnownPlace, knownPlaces } from "@/features/places/known";
import { placePlan } from "@/features/shelf/actions";
import { canLeaveItsTime, LooseTimes } from "@/features/shelf/loose-times";
import { withLostTime } from "@/features/shelf/words";
import { figureOf } from "@/features/spaces/avatar";
import { WhoGoes } from "@/features/who-goes/faces";
import { wornAt } from "@/features/who-goes/who-goes";
import { stampAt } from "@/lib/clock";
import type { Activity } from "@/lib/database.types";
import {
  BookingPart,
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
import { WideButton } from "./parts";
import { PeopleIn } from "./people-in";
import { PlacePart } from "./place-part";
import { hasMap, PlanMap } from "./plan-map";
import { CORNER, CORNER_GLASS, type MenuChoice, PlanMenu } from "./plan-menu";
import { PlanRows } from "./plan-rows";
import { ProblemLine } from "./problem-line";
import { PlanScene } from "./scene";
import { type Slide, Slides } from "./slides";
import { inFront, standing } from "./standing";
import { saidTimes, TimesLine } from "./times-line";
import { howFar, planObject, trackFor } from "./track";
import type { OpenablePlan, PanelView, TripFacts } from "./types";
import { EditsProvider, typedIn, usePlanEdits } from "./use-plan-edits";
import { whenRow } from "./when-row";
import { WhenView } from "./when-view";

/** What the panel asks of the plan in it. */
export type LeavePlan = {
  /**
   * Before it closes: saves what is typed, and is done once that shows on the
   * page, or after a moment.
   */
  leave: () => Promise<void>;
  /** One step back, as Done goes. True once that closed it. */
  back: () => Promise<boolean>;
};

/** Longer than this a closing panel would seem not to have heard the tap. */
const CLOSES_WITHIN_MS = 1000;
/** Behind Done lie the three dots, with "Delete" among them. */
const DONE_SETTLES_MS = 1000;

/**
 * One plan, opened. Its front says what is known, a row for each thing, and a
 * tap on a row turns to where that one thing is changed. Nothing there needs
 * saving. There is no other way to change it, so there is none to look for.
 */
export function OpenedPlan({
  plan,
  activities,
  trip,
  startsOn,
  night,
  leaving,
  onLost,
  onRemove,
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
  /** Words typed in this part of it could not be saved after they went on. */
  onLost: (view: PanelView, why: string | null) => void;
  /** It is being deleted. Call it within what deletes it. */
  onRemove: () => void;
  onClose: () => Promise<void>;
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
  const { shown, edits, goOn, act, forget } = usePlanEdits(
    plan.activity,
    activities,
    trip,
    places,
  );
  const first = startsOn === "edit" ? "plan" : startsOn;
  // The views gone through, so that Done goes back one step.
  const [path, setPath] = useState<PanelView[]>([first]);
  // One that is over stays as it was, until somebody asks to change it.
  const [isUnlocked, setUnlocked] = useState(startsOn === "edit");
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
  const lost = (why: string | null) => onLost(view, why);
  const back = async () => {
    const to = path.slice(0, -1);
    if (to.length === 0) {
      await onClose();
      return true;
    }
    void goOn({ done: to[to.length - 1] === "plan", lost });
    forget();
    settleTaps(DONE_SETTLES_MS);
    setPath(to);
    return false;
  };
  useImperativeHandle(leaving, () => ({
    leave: () =>
      Promise.race([
        goOn({ done: true, lost }),
        new Promise<void>((late) => setTimeout(late, CLOSES_WITHIN_MS)),
      ]),
    back,
  }));

  let side: ReactNode;
  if (view === "plan") {
    side = (
      <Front
        plan={current}
        activities={activities}
        places={places}
        trip={trip}
        photo={photo.shown}
        night={night}
        act={act}
        onView={open}
        onPhoto={() => picker.current?.click()}
        isUnlocked={isUnlocked}
        onUnlock={() => setUnlocked(true)}
        onRemove={onRemove}
        onClose={onClose}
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
          {(view === "booking" || view === "contact") && (
            <BookingPart
              activity={shown}
              trip={trip}
              ticket={plan.ticket}
              startsOnMore={view === "contact"}
            />
          )}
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
        className={path.length > 1 || view !== first ? "plan-turn" : ""}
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

function Front({
  plan,
  activities,
  places,
  trip,
  photo,
  night,
  act,
  onView,
  onPhoto,
  isUnlocked,
  onUnlock,
  onRemove,
  onClose,
}: {
  plan: OpenablePlan;
  activities: Activity[];
  places: KnownPlace[];
  trip: TripFacts;
  photo: string | null;
  night: string | null;
  act: (words: string, change: PlanChange) => void;
  onView: (view: PanelView) => void;
  /** Opens the phone's photo picker. */
  onPhoto: () => void;
  /** It can be changed although it is over. */
  isUnlocked: boolean;
  onUnlock: () => void;
  onRemove: () => void;
  onClose: () => Promise<void>;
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
  const isLocked = settled && !isUnlocked;

  const isWorn = wornAt(trip.people);
  const outfits = trip.looks.filter(
    ({ outfit }) => plan.worn.includes(outfit.id) && isWorn(activity, outfit),
  );
  const worn = standing(outfits);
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
  const canReschedule = trip.days.some((day) => !now || day >= now.today);

  const remove = async () => {
    await onClose();
    let removed: RemovedPlan | undefined;
    run(
      `Deleted ${activity.title}`,
      async () => {
        onRemove();
        removed = await removePlan(trip.spaceKey, activity.id);
      },
      async () => {
        if (removed) await restorePlan(trip.spaceKey, removed);
      },
      { now: true },
    );
  };
  const toIdeas = () => {
    let before: PlanBefore = [];
    onClose();
    run(
      withLostTime(`${activity.title} is with your ideas now`, activity, {
        // An idea keeps no time.
        start_time: null,
      }),
      async () => {
        const spot = { to: "shelf" } as const;
        before = (await placePlan(trip.spaceKey, activity.id, spot)).undo;
      },
      () => putBackPlans(trip.spaceKey, before),
    );
  };
  const choices: MenuChoice[] = [
    // Its rows are what changes it. Once it is over they wait for this.
    isLocked
      ? { label: "Edit", icon: Pencil, onChoose: onUnlock }
      : {
          label: "Change the name",
          icon: Pencil,
          onChoose: () => onView("name"),
        },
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

  // While it is going on, whoever goes stands on its times, as far along as
  // the day is.
  const underWay = along !== null && (
    <span className="mt-2 mb-1.5 block">
      <span className="sr-only">{saidTimes(stops)}</span>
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
    </span>
  );

  return (
    <>
      <Slides slides={slides} pale={skipped} isTall={worn.length > 0}>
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
            {isLocked ? (
              <PlanName title={activity.title} pale={skipped} />
            ) : (
              <button
                type="button"
                aria-description="Change the name"
                className="min-w-0 flex-1 cursor-pointer text-left"
                onClick={() => onView("name")}
              >
                <PlanName title={activity.title} />
              </button>
            )}
          </h2>
          <WhoGoes
            plan={activity}
            people={trip.people}
            onOpen={isLocked ? undefined : () => onView("who")}
            className="-my-1 -mr-1 max-w-1/2 shrink-0"
          />
        </div>
        {!settled && plan.problem && plan.problem.kind !== "not-booked" && (
          <ProblemLine
            key={plan.problem.key}
            planId={activity.id}
            problem={plan.problem}
            trip={trip}
            onView={onView}
          />
        )}
        <PlanRows
          plan={plan}
          activities={activities}
          places={places}
          trip={trip}
          now={now}
          when={whenRow(activity, stops, trip.days.length > 7)}
          underWay={underWay}
          isBehind={settled}
          isLocked={isLocked}
          hasBegun={begun}
          worn={outfits}
          front={front}
          act={act}
          onView={onView}
        />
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
        onDone={() => {
          const { day, end_day, start_time, end_time, status } = draft;
          // Each pick was settled as it was made, so only the signal can fail.
          void onPick({ day, end_day, start_time, end_time, status });
          onDone();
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
