import { Plus } from "lucide-react";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { frost } from "@/components/kit/day";
import type { DayTurn, OneOf } from "@/features/navigation/title-bar";
import { OBJECTS } from "@/features/pictures/set";
import { pickPicture, planPictures } from "@/features/pictures/subjects";
import type { ViewChoice } from "@/features/schedule/view-button";
import { ViewLine } from "@/features/schedule/view-button";
import { figureOf } from "@/features/spaces/avatar";
import { TwoFaces } from "@/features/spaces/face";
import type { Activity, Person } from "@/lib/database.types";
import { formatMonthDay, formatWeekday } from "@/lib/dates";
import { routes } from "@/lib/routes";
import { FaceOf } from "../carousel/whose";
import { DAY_PARTS, type DayPart, placeAtEnd } from "../place";
import { AtFeet, Bay, Bays, MANY_DAYS } from "./bay";
import { carryDays, carryParts } from "./carry";
import { fitOf } from "./fit";
import { carouselHref, shelvesHref, standId } from "./hrefs";
import { MoveLook } from "./move-look";
import { StartLook } from "./new-look";
import { partShelves, standsBetween, stepOver, timeOfStand } from "./one-day";
import type { WardrobeProps } from "./read";
import { countLooks, lookFor, type Shelf, type Stand } from "./shelves";
import { ShelvesView } from "./shelves-view";
import { BackToShelf, ShowDressing } from "./show-dressing";
import { EmptyStand, FirstStand, isBare, LookStand } from "./stand";
import { viewChoices } from "./view-choices";
import styles from "./wardrobe.module.css";

const hrefFor = (
  { spaceKey, trip }: WardrobeProps,
  to: { person: Person | null; day: string | null },
) => shelvesHref(spaceKey, trip.id, { who: to.person?.id, day: to.day });

/** Where the stage opens for whoever's wardrobe this is, if they have looks. */
export function stageHref({
  spaceKey,
  trip,
  person,
  next,
}: WardrobeProps): string | null {
  const look = next.get(person?.id ?? null);
  return look ? routes.outfit(spaceKey, trip.id, look.id) : null;
}

/**
 * One step earlier or later in its day, for the look on the stage. Only one
 * without a plan can move: the others are worn when their plan is.
 */
export function StepInDay({ spaceKey, shelves, dressing }: WardrobeProps) {
  const shelf = shelves.find(({ stands }) =>
    stands.some(({ outfit }) => outfit?.id === dressing),
  );
  const stand = shelf?.stands.find(({ outfit }) => outfit?.id === dressing);
  if (!shelf || !stand?.outfit?.day || stand.plan) return null;
  return (
    <MoveLook
      spaceKey={spaceKey}
      outfitId={stand.outfit.id}
      name={stand.name}
      day={stand.outfit.day}
      place={stand.place}
      earlier={stepOver(stand, shelf.stands, "earlier")}
      later={stepOver(stand, shelf.stands, "later")}
    />
  );
}

const looksOn = (shelves: Shelf[], day: string) =>
  shelves.filter((shelf) => shelf.day === day);

/** The strip's title: whose wardrobe it is, or the day that fills it. */
export function wardrobeTitle(props: WardrobeProps): {
  line: string;
  one?: OneOf;
  days?: DayTurn;
} {
  const { day, days, people, person, shelves } = props;
  if (day) {
    const at = days.indexOf(day);
    const to = (other: string | undefined) =>
      other && { day: other, href: hrefFor(props, { person, day: other }) };
    const looks = countLooks(looksOn(shelves, day), true);
    return {
      line: person && people.length > 1 ? `${person.name}, ${looks}` : looks,
      days: {
        day,
        earlier: to(days[at - 1]) || undefined,
        later: to(days[at + 1]) || undefined,
      },
    };
  }
  const line = countLooks(shelves);
  if (!person || people.length < 2) return { line };
  const next = people[(people.indexOf(person) + 1) % people.length];
  return {
    line,
    one: {
      name: person.name,
      before: {
        label: `Show ${next.name}’s outfits`,
        href: hrefFor(props, { person: next, day: null }),
        picture: <TwoFaces front={person} behind={next} />,
      },
    },
  };
}

/** The first day with something on its shelf, for "One day". */
const firstBusy = ({ shelves, days }: WardrobeProps) =>
  shelves.find((shelf) => shelf.day && shelf.stands.length > 0)?.day ?? days[0];

/** What an address names, by its plan or its look, and the day it is on. */
export function standAt(shelves: Shelf[], at: string | undefined) {
  const shelf = shelves.find(({ stands }) =>
    stands.some(({ plan, outfit }) => plan?.id === at || outfit?.id === at),
  );
  return at && shelf ? { at, day: shelf.day } : null;
}

/** One look, one after the other, every day at once, or one day. */
export function WardrobeView({
  at,
  ...props
}: WardrobeProps & { at?: string }) {
  const { spaceKey, trip, person, shelves, day, days } = props;
  return (
    <ShelvesView
      spaceKey={spaceKey}
      tripId={trip.id}
      who={person?.id}
      look={stageHref(props)}
      day={day}
      days={days}
      busy={firstBusy(props)}
      came={standAt(shelves, at)}
    />
  );
}

/** The same from the stage, for the look that is on it. */
export function viewsFromStage(props: WardrobeProps): ViewChoice[] {
  const { spaceKey, trip, person, shelves, dressing } = props;
  const day = standAt(shelves, dressing ?? undefined)?.day;
  const to = {
    who: person?.id,
    at: dressing,
    stand: standId({ look: dressing }),
  };
  return viewChoices({
    look: dressing && routes.outfit(spaceKey, trip.id, dressing),
    carousel: carouselHref(spaceKey, trip.id, to),
    all: shelvesHref(spaceKey, trip.id, to),
    day: shelvesHref(spaceKey, trip.id, {
      ...to,
      day: day ?? firstBusy(props),
    }),
  });
}

/** The other people's looks, one line each, for the menu on the stage. */
export function OthersLines(props: WardrobeProps) {
  const { spaceKey, trip, people, person, next } = props;
  const others = people.filter(({ id }) => id !== person?.id);
  return others.map((one) => {
    const look = next.get(one.id);
    return (
      <ViewLine
        key={one.id}
        picture={<FaceOf figure={figureOf(one.avatar)} />}
        label={`${one.name}’s outfits`}
        href={
          look
            ? routes.outfit(spaceKey, trip.id, look.id)
            : hrefFor(props, { person: one, day: null })
        }
      />
    );
  });
}

/** Every look on the shelves once, by id, in the order of the trip. */
export const looksInOrder = ({ shelves }: WardrobeProps): string[] => [
  ...new Set(
    shelves.flatMap(({ stands }) =>
      stands.flatMap(({ outfit }) => (outfit ? [outfit.id] : [])),
    ),
  ),
];

export function Wardrobe(props: WardrobeProps) {
  const { day } = props;
  return (
    <div
      className={`mx-auto w-full max-w-[150rem] px-1.5 pt-[calc(var(--frame-top)+0.75rem)] pb-[calc(var(--frame-bottom)+1.5rem)] md:px-5 md:pt-[calc(var(--frame-top)+1.25rem)]`}
    >
      {day ? <OneDay {...props} day={day} /> : <EveryDay {...props} />}
      <BackToShelf />
    </div>
  );
}

const objectFor = (plan: Activity | null) =>
  plan && pickPicture(planPictures(plan), OBJECTS);

/**
 * The shelves as a column beside the stage, on a screen with room for both,
 * with the look on the stage ringed. It fills the height it is given and
 * slides when there are more days.
 */
export function ShelvesBeside(props: WardrobeProps) {
  return (
    <nav
      className={styles.beside}
      aria-label="All outfits"
      // On a very wide screen the room gives two columns of days more width.
      data-columns={props.shelves.length >= MANY_DAYS ? 2 : undefined}
    >
      {props.dressing && <ShowDressing outfitId={props.dressing} />}
      <EveryDay {...props} />
    </nav>
  );
}

/** The look worn for what its day is about, if there is one. */
const mainStand = ({ main, stands }: Shelf) =>
  stands.find(
    ({ plan, outfit }) =>
      main &&
      (plan?.id === main.id || outfit?.plans.some(({ id }) => id === main.id)),
  );

/** Where the picture of what a day is about goes, and which one it is. */
function pictureOf(shelf: Shelf) {
  if (!shelf.day) return { object: OBJECTS.suitcase };
  const worn = mainStand(shelf);
  // An empty hanger has it under it already.
  if (worn && isBare(worn)) return { object: null };
  return {
    object: objectFor(shelf.main),
    besideLook: worn && shelf.stands,
  };
}

/** The picture beside the look it belongs to. */
function ForLook({ shelf, stand }: { shelf: Shelf; stand: Stand }) {
  const object = stand === mainStand(shelf) && pictureOf(shelf).object;
  return object ? <AtFeet object={object} /> : null;
}

/** A shelf for each day, with the looks worn then. */
function EveryDay(props: WardrobeProps) {
  const { spaceKey, shelves, person, outfits } = props;
  const carried = carryDays(shelves);
  const isEmpty =
    outfits.length === 0 && shelves.every(({ stands }) => stands.length === 0);
  // Looks with neither a plan nor a day have a shelf of their own, last.
  return (
    <Bays
      count={shelves.length}
      fit={fitOf(shelves)}
      carry={{ spaceKey, shelves: carried }}
    >
      {shelves.map((shelf, at) => (
        <Bay
          key={shelf.day ?? "none"}
          id={shelf.day ? `day-${shelf.day}` : undefined}
          name={
            shelf.day ? (
              <Link
                href={hrefFor(props, { person, day: shelf.day })}
                className={styles.dayLink}
                aria-label={`${formatWeekday(shelf.day)}, morning to evening`}
              >
                {formatWeekday(shelf.day)}
              </Link>
            ) : (
              "Any day"
            )
          }
          line={shelf.day ? formatMonthDay(shelf.day) : "No day yet"}
          shelf={carried[at]}
          {...pictureOf(shelf)}
        >
          {isEmpty && at === 0 && shelf.day && (
            <FirstStand day={shelf.day} wearer={person} />
          )}
          {shelf.stands.map((stand) => (
            <Fragment key={`${stand.outfit?.id}${stand.plan?.id}`}>
              <ForLook shelf={shelf} stand={stand} />
              <OnShelf {...props} stand={stand} />
            </Fragment>
          ))}
        </Bay>
      ))}
    </Bays>
  );
}

const PART_OBJECTS = {
  morning: OBJECTS.wake,
  afternoon: OBJECTS.fire,
  evening: OBJECTS.sleep,
} satisfies Record<DayPart, unknown>;

function OneDay(props: WardrobeProps & { day: string }) {
  const { spaceKey, day, shelves, activities } = props;
  const stands = looksOn(shelves, day).flatMap((shelf) => shelf.stands);
  const plans = activities.filter((plan) => plan.day === day);
  const parts = partShelves(stands, plans);
  const carried = carryParts(day, parts);
  return (
    <Bays
      count={parts.length}
      fit={fitOf(parts, { told: true })}
      carry={{ spaceKey, shelves: carried }}
    >
      {parts.map(({ part, label, line, stands: here }, at) => (
        <Bay
          key={part}
          name={label}
          line={line}
          object={PART_OBJECTS[part]}
          shelf={carried[at]}
          add={<AddHere {...props} part={part} stands={here} />}
        >
          {here.map((stand) => (
            <OnShelf
              key={`${stand.outfit?.id}${stand.plan?.id}`}
              {...props}
              stand={stand}
              told={<Told stand={stand} all={stands} />}
            />
          ))}
        </Bay>
      ))}
    </Bays>
  );
}

/** What there is room to say beside a look: when, and where or around what. */
function Told({ stand, all }: { stand: Stand; all: Stand[] }) {
  const { plan, outfit } = stand;
  const place = plan?.location?.split(",")[0];
  const choices = outfit?.looks.length ?? 1;
  return (
    <>
      <span className="block font-extrabold">
        {plan ? (timeOfStand(stand) ?? "Any time") : "No plan"}
      </span>
      <span className="as-typed line-clamp-4 font-medium">
        {choices > 1
          ? `${choices} choices`
          : plan
            ? place
            : standsBetween(stand, all)}
      </span>
    </>
  );
}

/** The plus on a part of the day: a look there, with no plan needed. */
function AddHere({
  person,
  day,
  part,
  stands,
}: WardrobeProps & { day: string; part: DayPart; stands: Stand[] }) {
  const label = DAY_PARTS.find(({ key }) => key === part)?.label ?? "";
  const places = stands.map(({ place }) => place);
  return (
    <StartLook
      wornFor={{ day, place: placeAtEnd(part, places) }}
      wearer={person?.id ?? null}
      label={`Add an outfit for ${formatWeekday(day)} ${label.toLowerCase()}`}
      className={`${frost("button")} ${styles.addButton} press`}
    >
      <Plus className="size-5.5" strokeWidth={2.2} aria-hidden />
    </StartLook>
  );
}

/** A look, or the plan that still needs one, on whichever shelf it stands. */
function OnShelf({
  spaceKey,
  shelves,
  person,
  day,
  dressing,
  stand,
  told,
}: WardrobeProps & {
  stand: Stand;
  told?: ReactNode;
}) {
  const { outfit, plan } = stand;
  const isFirst = shelves.every(({ stands }) => stands.every(isBare));
  if (!outfit) {
    return (
      <EmptyStand
        stand={stand}
        plan={plan as Activity}
        object={objectFor(plan)}
        wearer={person}
        isFirst={isFirst}
        told={told}
      />
    );
  }
  return (
    <LookStand
      stand={stand}
      outfit={outfit}
      object={objectFor(lookFor(outfit, plan?.day)) ?? OBJECTS.suitcase}
      wearer={person}
      spaceKey={spaceKey}
      day={day}
      isDressing={outfit.id === dressing}
      isFirst={isFirst}
      told={told}
    />
  );
}
