import { Plus } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Empty } from "@/components/empty";
import { AREA_ICONS } from "@/components/icons";
import { frost } from "@/components/kit/day";
import { AddButton } from "@/features/navigation/add-button";
import type { DayTurn, OneOf } from "@/features/navigation/title-bar";
import { OBJECTS } from "@/features/pictures/set";
import { pickPicture, planPictures } from "@/features/pictures/subjects";
import { ViewButton } from "@/features/schedule/view-button";
import type { Activity, Person } from "@/lib/database.types";
import {
  formatMonthDay,
  formatShortDay,
  formatTime,
  formatWeekday,
} from "@/lib/dates";
import { routes } from "@/lib/routes";
import { DAY_PARTS, type DayPart, placeAtEnd } from "../place";
import { Bay, Bays, MANY_DAYS } from "./bay";
import { fitOf } from "./fit";
import { carouselHref, shelvesHref } from "./hrefs";
import { MoveLook } from "./move-look";
import { NewLook, StartLook } from "./new-look";
import {
  canWearFor,
  partShelves,
  standsBetween,
  stepOver,
  timeOfStand,
} from "./one-day";
import type { WardrobeProps } from "./read";
import { countLooks, type Shelf, type Stand } from "./shelves";
import { BackToShelf, ShowDressing } from "./show-dressing";
import { EmptyStand, LookStand } from "./stand";
import { viewChoices } from "./view-choices";
import { ViewLines } from "./view-lines";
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

/** Back from the stage to the shelf the look stands on. */
export function closeHref(props: WardrobeProps): string {
  const { person, day, dressing } = props;
  return `${hrefFor(props, { person, day })}#outfit-${dressing}`;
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
  const at = people.indexOf(person);
  const to = (other: Person | undefined) =>
    other && {
      name: other.name,
      label: `${other.name}’s outfits`,
      href: hrefFor(props, { person: other, day: null }),
    };
  return {
    line,
    one: {
      name: person.name,
      before: to(people[at - 1]),
      after: to(people[at + 1]),
    },
  };
}

/** The first day with something on its shelf, for "One day". */
const firstBusy = ({ shelves, days }: WardrobeProps) =>
  shelves.find((shelf) => shelf.day && shelf.stands.length > 0)?.day ?? days[0];

/** One look, one after the other, every day at once, or one day. */
export function WardrobeView(props: WardrobeProps) {
  const { spaceKey, trip, day, person } = props;
  const look = stageHref(props);
  return (
    <ViewButton
      tour="outfits-view"
      current={day ? "day" : "all"}
      choices={viewChoices({
        look,
        carousel: look && carouselHref(spaceKey, trip.id, { who: person?.id }),
        all: hrefFor(props, { person, day: null }),
        day: hrefFor(props, { person, day: day ?? firstBusy(props) }),
      })}
    />
  );
}

/**
 * The same from the stage, as lines in its menu: this look where it is worn,
 * with the others beside it, and the day it is for.
 */
export function ViewsFromStage(props: WardrobeProps) {
  const { spaceKey, trip, person, shelves, dressing } = props;
  const worn = shelves.find(
    ({ day, stands }) =>
      day && stands.some(({ outfit }) => outfit?.id === dressing),
  );
  const day = worn?.day ?? firstBusy(props);
  const to = { who: person?.id, at: dressing };
  return (
    <ViewLines
      lines={[
        { label: "One day", href: hrefFor(props, { person, day }) },
        { label: "Carousel", href: carouselHref(spaceKey, trip.id, to) },
      ]}
    />
  );
}

/** The other people's looks, one line each, for the menu on the stage. */
export function OthersLines(props: WardrobeProps) {
  const { spaceKey, trip, people, person, next } = props;
  const others = people.filter(({ id }) => id !== person?.id);
  return (
    <ViewLines
      lines={others.map((one) => {
        const look = next.get(one.id);
        return {
          label: `${one.name}’s looks`,
          href: look
            ? routes.outfit(spaceKey, trip.id, look.id)
            : hrefFor(props, { person: one, day: null }),
        };
      })}
    />
  );
}

/** Every look on the shelves once, by id, in the order of the trip. */
export const looksInOrder = ({ shelves }: WardrobeProps): string[] => [
  ...new Set(
    shelves.flatMap(({ stands }) =>
      stands.flatMap(({ outfit }) => (outfit ? [outfit.id] : [])),
    ),
  ),
];

/** Where a look without a plan goes in each part of a day: after the rest. */
const partsOf = (stands: Stand[]) =>
  DAY_PARTS.map(({ key, label }) => ({
    label,
    place: placeAtEnd(
      key,
      stands.map(({ place }) => place),
    ),
  }));

/** "+ Look": for a plan that has none, for another one, or just for a day. */
export function AddLook({
  person,
  day,
  activities,
  outfits,
  shelves,
}: WardrobeProps) {
  const looksFor = (plan: Activity) =>
    outfits.filter(
      ({ person_id, pieces, plans }) =>
        pieces.length > 0 &&
        (!person || !person_id || person_id === person.id) &&
        plans.some(({ id }) => id === plan.id),
    ).length;
  const days = (day ? looksOn(shelves, day) : shelves).flatMap((shelf) => {
    const on = shelf.day;
    if (!on) return [];
    const plans = activities
      .filter((plan) => plan.day === on && canWearFor(plan))
      .map((plan) => ({
        id: plan.id,
        title: plan.title,
        time: plan.start_time && formatTime(plan.start_time),
        picture: objectFor(plan),
        looks: looksFor(plan),
      }));
    return [
      {
        day: on,
        label: formatShortDay(on),
        plans,
        parts: partsOf(shelf.stands),
      },
    ];
  });
  if (days.length === 0) return null;
  return (
    <span data-tour="outfits-add" className="inline-flex">
      <AddButton adds="Look" title="New look">
        <NewLook days={days} wearer={person?.id ?? null} />
      </AddButton>
    </span>
  );
}

export function Wardrobe(props: WardrobeProps) {
  const { shelves, outfits, day } = props;
  const isEmpty = shelves.every(({ stands }) => stands.length === 0);
  return (
    <div
      className={`mx-auto w-full max-w-[150rem] px-1.5 pt-[calc(var(--frame-top)+0.75rem)] pb-[calc(var(--frame-bottom)+1.5rem)] md:px-5 md:pt-[calc(var(--frame-top)+1.25rem)]`}
    >
      {outfits.length === 0 && isEmpty && (
        <div className={`${frost("open")} mb-5 rounded-3xl`}>
          <Empty icon={AREA_ICONS.outfits} title="No looks yet">
            One for the drive, one for dinner, one for the slopes. Add the first
            at the top, and what you put on it joins the packing list.
          </Empty>
        </div>
      )}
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
      aria-label="All looks"
      // On a very wide screen the room gives two columns of days more width.
      data-columns={props.shelves.length >= MANY_DAYS ? 2 : undefined}
    >
      {props.dressing && <ShowDressing outfitId={props.dressing} />}
      <EveryDay {...props} />
    </nav>
  );
}

/** A shelf for each day, with the looks worn then. */
function EveryDay(props: WardrobeProps) {
  const { shelves, person } = props;
  // Looks with neither a plan nor a day have a shelf of their own, last.
  return (
    <Bays count={shelves.length} fit={fitOf(shelves)}>
      {shelves.map((shelf) => (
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
          object={shelf.day ? objectFor(shelf.main) : OBJECTS.suitcase}
        >
          {shelf.stands.map((stand) => (
            <OnShelf
              key={`${stand.outfit?.id}${stand.plan?.id}`}
              {...props}
              stand={stand}
            />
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
  const { day, shelves, activities } = props;
  const stands = looksOn(shelves, day).flatMap((shelf) => shelf.stands);
  const plans = activities.filter((plan) => plan.day === day);
  const parts = partShelves(stands, plans);
  return (
    <Bays count={parts.length} fit={fitOf(parts, { told: true })}>
      {parts.map(({ part, label, line, stands: here }) => (
        <Bay
          key={part}
          name={label}
          line={line}
          object={PART_OBJECTS[part]}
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
      label={`Add a look for ${formatWeekday(day)} ${label.toLowerCase()}`}
      className={`${frost("button")} ${styles.addButton} press`}
    >
      <Plus className="size-5.5" strokeWidth={2.2} aria-hidden />
    </StartLook>
  );
}

/** A look, or the plan that still needs one, on whichever shelf it stands. */
function OnShelf({
  spaceKey,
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
  if (!outfit) {
    return (
      <EmptyStand
        stand={stand}
        plan={plan as Activity}
        object={objectFor(plan)}
        wearer={person}
        told={told}
      />
    );
  }
  return (
    <LookStand
      stand={stand}
      outfit={outfit}
      object={objectFor(plan) ?? OBJECTS.suitcase}
      wearer={person}
      spaceKey={spaceKey}
      day={day}
      isDressing={outfit.id === dressing}
      told={told}
    />
  );
}
