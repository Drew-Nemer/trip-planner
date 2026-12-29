"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useEffect, useOptimistic, useState, useTransition } from "react";
import { dismissToast } from "@/components/kit/toast";
import { saved } from "@/components/save-failed";
import { useNow } from "@/components/use-now";
import { stampOf } from "@/features/itinerary/over";
import { findThings } from "@/features/packing/typing";
import type { BuildingName } from "@/features/pictures/building-files";
import type { Scene } from "@/features/pictures/scenery";
import { SceneryPicture } from "@/features/pictures/scenery-picture";
import type { SunTimes } from "@/features/sky/sun";
import type { Stamp } from "@/lib/clock";
import type { Activity } from "@/lib/database.types";
import { addWhileLeaving, saveLeaving } from "./actions";
import { AddThing, type NewThing } from "./add-thing";
import { AllIn, type Leaver, type StandingBag, TomorrowsLook } from "./all-in";
import {
  applied,
  clearPlace,
  clearTonight,
  everythingIn,
  type LeavingChange,
  type LeavingState,
  reopenPlace,
  startsGoingHome,
  theRestIn,
  undoing,
} from "./change";
import { type CheckedThing, checkLeaving, type LeavingCheck } from "./check";
import { House } from "./house";
import styles from "./leaving.module.css";
import type { Leaving } from "./leavings";
import { hourOf, lightOutside } from "./light";
import { OpenedRoom } from "./opened-room";
import { isClear, PLACES, type Place, placeOf } from "./places";
import { Shelf } from "./shelf";
import { isDeparture, type Said } from "./steps";
import { namesOf } from "./things";
import { countdown, onTheDay, theDayBefore, whereAndWhen } from "./words";

/** Long enough to see the last light go out before the house is left. */
const LAST_LIGHT = 500;

const isEmpty = ({ looked, again, answers }: LeavingChange) =>
  !looked?.length && !again?.length && !answers?.length;

/** Whether nothing is known of the bag, so there is nothing to check. */
const hasNoList = ({ places, wearing }: LeavingCheck) =>
  wearing.length === 0 && places.every(({ things }) => things.length === 0);

export type CheckoutProps = {
  spaceKey: string;
  tripId: string;
  tripStart: string;
  leaving: Leaving;
  state: LeavingState;
  /** Ids of what they put on that day, which is never asked for. */
  worn: string[];
  people: { id: string; name: string }[];
  leavers: Leaver[];
  /** With the bag each one lies in, if it lies in one. */
  bags: (StandingBag & { inside: string | null })[];
  /** Who gifts are likely for. */
  whoFor: string[];
  /** How far along the journey someone said they were. */
  said: Said[];
  /** The journey they leave for, and what to call it. */
  ride: Activity | null;
  word: string | null;
  scene: Scene;
  sun: SunTimes;
  building: BuildingName;
  directions: string | null;
  /** The way from where the journey ends. */
  onward: string | null;
  /** The day, or the bag it was opened from. */
  back: string;
  packing: string;
  nowOnServer: Stamp | null;
};

/**
 * The check before leaving a place. It opens as the evening before or as the
 * last look, by the date, and shows them outside with their bags once every
 * light is off.
 */
export function Checkout(props: CheckoutProps) {
  const { spaceKey, tripId, tripStart, leaving, people, word } = props;
  const { day, kind, by } = leaving;
  const now = useNow(props.nowOnServer);
  const [state, show] = useOptimistic(
    props.state,
    (current: LeavingState, change: LeavingChange) =>
      applied(current, leaving, change),
  );
  const [, startTransition] = useTransition();
  const checkOf = ({ items, ticks }: LeavingState) =>
    checkLeaving({
      leaving,
      tripStart,
      items,
      ticks,
      worn: new Set(props.worn),
    });
  const check = checkOf(state);

  const [isOutside, setOutside] = useState(check.done);
  const [opened, setOpened] = useState<Place | null>(null);
  const [adding, setAdding] = useState(false);
  /**
   * Takes back the last tap that packed something, where another tap on the
   * same room would not: the evening before, and once they are outside.
   */
  const [undo, setUndo] = useState<LeavingChange | null>(null);
  /** Takes back having arrived. */
  const [arrived, setArrived] = useState<{ takeBack: () => void } | null>(null);

  const evening = now !== null && now.today < day;
  // Never while someone is typing what to add: another phone may finish first.
  const outside = isOutside && check.done && !adding;
  const everyThing = [
    ...check.places.flatMap(({ things }) => things),
    ...check.fromTrip,
  ];
  const names = namesOf(everyThing, people);

  // They go outside with the last light, whoever put it out: this phone or
  // another one.
  useEffect(() => {
    if (!check.done) {
      setOutside(false);
      return;
    }
    const leave = setTimeout(() => {
      dismissToast();
      setOutside(true);
    }, LAST_LIGHT);
    return () => clearTimeout(leave);
  }, [check.done]);

  function save(change: LeavingChange): LeavingChange {
    const all = startsGoingHome(change, leaving, state);
    const undo = undoing(state, leaving, all);
    startTransition(async () => {
      show(all);
      const worked = await saved(() =>
        saveLeaving(spaceKey, tripId, leaving, all),
      );
      if (!worked) setUndo(null);
    });
    return undo;
  }

  /** Saves a tap that packs something, and how to take it back. */
  function lightsOut(change: LeavingChange) {
    const takesBack = save(change);
    const { done } = checkOf(applied(state, leaving, change));
    if (done || evening) setUndo(takesBack);
  }

  const placeAt = (place: Place) =>
    check.places.find((one) => one.place === place) ?? check.places[0];

  const clear = (place: Place) =>
    lightsOut(
      evening
        ? clearTonight(check, place, leaving)
        : clearPlace(check, place, leaving),
    );

  function tapRoom(place: Place) {
    const at = placeAt(place);
    if (!at.clear) return clear(place);
    // Leaving home, a room with nothing in it has no light to put back on.
    const change = reopenPlace(check, place, leaving);
    if (isEmpty(change)) return setOpened(place);
    save(change);
    setUndo(null);
  }

  const answer = (id: string, as: CheckedThing["answer"]) =>
    lightsOut({ answers: [{ id, as }] });
  /** Puts in what is still out of these, or takes all of them out again. */
  function toggle(things: CheckedThing[]) {
    const out = things.filter((thing) => thing.answer === "out");
    const as = out.length > 0 ? "in" : "out";
    const answers = (out.length > 0 ? out : things).map(({ item }) => ({
      id: item.id,
      as: as as CheckedThing["answer"],
    }));
    lightsOut({ answers });
  }

  const add = (thing: NewThing) =>
    addWhileLeaving(
      spaceKey,
      tripId,
      { day, kind },
      {
        ...thing,
        spot: thing.as === "spot" ? (opened ?? undefined) : undefined,
      },
    );

  /** What is on the list and could be meant, but isn't where it's added. */
  const find = (typed: string) =>
    findThings(
      everyThing
        .filter(
          ({ item, answer, last }) =>
            answer === "out" &&
            !item.home_only &&
            (opened ? placeOf(item) !== opened : !last),
        )
        .map(({ item }) => item),
      typed,
    ).map(({ name }) => name);

  const minutes = now?.minutes ?? hourOf(by ?? "12:00");
  const light = lightOutside(props.sun, minutes);
  const snow = props.scene.startsWith("snowy");
  const night = light === "night" && !outside;

  const left =
    now?.today === day
      ? countdown(
          leaving,
          now.minutes,
          props.ride !== null && isDeparture(leaving, props.ride),
        )
      : null;
  const strip =
    evening && now
      ? theDayBefore(leaving, word, now.today)
      : onTheDay(leaving, word, now?.today === day ? now.minutes : 0);

  return (
    <div className={styles.screen}>
      <SceneryPicture
        scene={props.scene}
        light={light === "day" ? "day" : "evening"}
        className={`size-full ${styles.scenery}`}
      />
      {night && <div className={styles.night} aria-hidden />}
      <header className={styles.strip} data-pale={outside ? "" : undefined}>
        <Link
          href={props.back}
          className={styles.close}
          aria-label="Close the check"
        >
          <X className="size-6" aria-hidden />
        </Link>
        <div className={`min-w-0 flex-1 ${styles.words}`} aria-live="polite">
          <h1
            className={styles.title}
            data-long={!outside && strip.title.length > 16 ? "" : undefined}
          >
            {outside ? "All in" : strip.title}
          </h1>
          <p className={styles.line}>
            {!outside
              ? strip.line
              : arrived
                ? "You’re there"
                : whereAndWhen(leaving)}
          </p>
        </div>
        {outside || undo ? (
          <button
            type="button"
            className={styles.undo}
            onClick={() => {
              if (arrived) return arrived.takeBack();
              setOutside(false);
              if (undo) save(undo);
              setUndo(null);
            }}
          >
            {undo || arrived ? "Undo" : "Look again"}
          </button>
        ) : (
          left && (
            <p
              className={styles.left}
              data-soon={left.soon ? "" : undefined}
              role="timer"
            >
              {left.text} {left.isLeft && <small>left</small>}
            </p>
          )
        )}
      </header>
      {outside ? (
        <AllIn
          spaceKey={spaceKey}
          tripId={tripId}
          leaving={leaving}
          said={props.said}
          now={now && stampOf(now)}
          ride={props.ride}
          word={word}
          directions={props.directions}
          onward={props.onward}
          onStep={(takeBack) => {
            setUndo(null);
            setArrived(takeBack ? { takeBack } : null);
          }}
          back={props.back}
          building={props.building}
          snow={snow}
          dark={light !== "day"}
          leavers={props.leavers}
          // A pouch in the suitcase is not one more to carry.
          bags={props.bags.filter((bag) => !bag.inside)}
        />
      ) : (
        house()
      )}
    </div>
  );

  function house() {
    const at = opened && placeAt(opened);
    const kinds: NewThing["as"][] = at
      ? ["spot"]
      : kind === "start"
        ? ["morning"]
        : evening
          ? ["morning", "souvenir"]
          : ["souvenir"];
    return (
      <>
        <House
          places={check.places}
          snow={snow}
          busy={at !== null}
          onTap={tapRoom}
          onOpen={setOpened}
        >
          {at && (
            <OpenedRoom
              key={at.place}
              at={at}
              names={names}
              leavesHome={kind === "start"}
              onAnswer={answer}
              onClose={() => setOpened(null)}
            />
          )}
        </House>
        {at && (
          // The room itself has a button to close it, and so does Escape.
          <div
            className={styles.scrim}
            aria-hidden
            onClick={() => setOpened(null)}
          />
        )}
        <div className={styles.foot}>{at ? roomFoot(at) : houseFoot()}</div>
        {adding && (
          <AddThing
            spaceKey={spaceKey}
            tripId={tripId}
            title={
              at
                ? `Found: ${PLACES[at.place].label.toLowerCase()}`
                : kinds[0] === "souvenir"
                  ? "From the trip"
                  : "Out for the morning"
            }
            kinds={kinds}
            whoFor={props.whoFor}
            bags={props.bags}
            things={everyThing}
            find={find}
            onAdd={add}
            onAnswer={answer}
            onClose={() => setAdding(false)}
          />
        )}
      </>
    );
  }

  function roomFoot(at: LeavingCheck["places"][number]) {
    const { place, things, clear: isDark } = at;
    const put = things.filter((thing) => thing.answer !== "out");
    const out = things.filter((thing) => thing.answer === "out");
    const partly =
      evening && out.some(({ last }) => last) && out.some(({ last }) => !last);
    return (
      <>
        <Shelf
          label="In the bag from here"
          things={put}
          names={names}
          empty="What goes in the bag from here shows up here."
          add="Add"
          onTap={toggle}
          onAdd={() => setAdding(true)}
        />
        <button
          type="button"
          className={styles.main}
          onClick={() => {
            if (!isDark) clear(place);
            setOpened(null);
          }}
        >
          {isDark ? "Done" : partly ? "The rest is packed" : isClear(place)}
        </button>
      </>
    );
  }

  function houseFoot() {
    if (kind === "start" && hasNoList(check)) {
      return (
        <>
          <p className={`${styles.shelf} ${styles.none}`}>
            Nothing is on the packing list yet, so there is nothing to look for.
          </p>
          <Link href={props.packing} className={styles.main}>
            Start the list
          </Link>
        </>
      );
    }
    const lasts = everyThing.filter(
      ({ item, last, answer }) =>
        last && !item.home_only && (answer === "out" || answer === "in"),
    );
    const tonight = theRestIn(check, leaving);
    const look = evening && props.leavers[0];
    return (
      <>
        <Shelf
          title={
            evening
              ? "Out for the morning"
              : kind === "start"
                ? "Last things in"
                : undefined
          }
          label="From the trip"
          first={
            look && (
              <div className={styles.tile}>
                <TomorrowsLook leaver={look} />
              </div>
            )
          }
          things={
            evening || kind === "start"
              ? [...lasts, ...check.fromTrip]
              : check.fromTrip
          }
          names={names}
          empty={
            evening || kind === "start"
              ? "Nothing has to stay out until the morning."
              : "Got anything on the trip? Add it so it isn’t left behind."
          }
          add={!evening && kind !== "start" ? "Souvenir" : "Add"}
          onTap={toggle}
          onAdd={() => setAdding(true)}
        />
        {evening && isEmpty(tonight) ? (
          <Link href={props.back} className={styles.main}>
            Done for tonight
          </Link>
        ) : (
          <button
            type="button"
            className={styles.main}
            onClick={() => {
              // After another look round, with nothing put back on.
              if (check.done) return setOutside(true);
              lightsOut(evening ? tonight : everythingIn(check, leaving));
            }}
          >
            {evening ? "The rest is packed" : "Everything’s in"}
          </button>
        )}
      </>
    );
  }
}
