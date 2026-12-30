import { Undo2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { OutfitFigure, type WornPiece } from "@/features/outfits/outfit-figure";
import {
  BagPicture,
  standingHeight,
} from "@/features/packing/room/bag-picture";
import { bagDrawing } from "@/features/pictures/bag-picture";
import {
  BUILDINGS,
  type BuildingName,
} from "@/features/pictures/building-files";
import { OpenPlan } from "@/features/plan-panel/panel-host";
import { planObject } from "@/features/plan-panel/track";
import type { Figure } from "@/features/spaces/avatar";
import type { Stamp } from "@/lib/clock";
import type { Activity, Bag } from "@/lib/database.types";
import styles from "./leaving.module.css";
import type { Leaving } from "./leavings";
import { hasSetOff, type Said, STEPS, type Step, stepNow } from "./steps";
import type { Reach } from "./taps";
import { bareOutBy, onTheTicket, rideAndTime } from "./words";

/** Someone who is leaving, in what they have on. */
export type Leaver = {
  id: string;
  name: string;
  figure: Figure;
  pieces: WornPiece[];
  styling: string | null;
};

export type StandingBag = Pick<Bag, "id" | "name" | "kind" | "color">;

/** Everyone's things are in: they are outside, with what they set off for. */
export function AllIn({
  leaving,
  said,
  now,
  ride,
  word,
  directions,
  onward,
  onReach,
  onStep,
  back,
  ...outside
}: Parameters<typeof Outside>[0] & {
  leaving: Leaving;
  /** How far they said they were. */
  said: Said[];
  now: Stamp | null;
  /** The journey they leave for, and what to call it. */
  ride: Activity | null;
  word: string | null;
  /** The way to where they set off from, and to where they go after it. */
  directions: string | null;
  onward: string | null;
  onReach: (reach: Reach) => void;
  /**
   * They have moved on, so what came before is no longer the last tap. Given
   * a way back once they are there, since the steps are gone then.
   */
  onStep: (takeBack?: () => void) => void;
  back: string;
}) {
  const { bags } = outside;
  const steps =
    now && ride && hasSetOff(leaving, ride, said, now)
      ? stepNow(ride, said, now)
      : null;
  const reached = steps?.reached ?? null;
  const next = steps?.next;
  const byHand = said.some(
    (one) => one.plan_id === ride?.id && one.step === reached,
  );
  // On the train, the way to the station is behind them.
  const way = reached === "board" || reached === "here" ? onward : directions;

  function reach(step: Step, isReached: boolean) {
    if (!ride) return;
    onStep(isReached && step === "here" ? () => reach(step, false) : undefined);
    onReach({
      day: leaving.day,
      planId: ride.id,
      step,
      reached: isReached,
    });
  }

  const ticket = ride && onTheTicket(ride);
  const by = bareOutBy(leaving);
  return (
    <>
      <Outside {...outside} />
      <div className={styles.foot} data-out>
        <section className={styles.ready}>
          <div className={styles.facts}>
            <div className="shrink-0">
              <h2 className={styles.title}>
                {bags.length === 0
                  ? "Ready to go"
                  : bags.length === 1
                    ? "1 bag"
                    : `${bags.length} bags`}
              </h2>
              {by && !steps && <p className="font-bold">{by}</p>}
            </div>
            {ride && (
              <>
                <p className="ml-auto min-w-0 text-right leading-5 font-extrabold">
                  <span className="line-clamp-2 first-letter:uppercase">
                    {rideAndTime(ride, word)}
                  </span>
                  {ticket && (
                    <span className="block text-sm leading-5 font-medium text-[#4a4756]">
                      {ticket}
                    </span>
                  )}
                </p>
                <Image
                  src={planObject(ride)}
                  alt=""
                  className="h-12 w-14 shrink-0 object-contain max-[23rem]:hidden"
                />
              </>
            )}
          </div>
          {next && (
            <div className={styles.steps}>
              <p aria-live="polite">
                {reached ? STEPS[reached].reached : "On the way"}
              </p>
              {reached && byHand && (
                <button
                  type="button"
                  aria-label="Undo"
                  onClick={() => reach(reached, false)}
                >
                  <Undo2 className="size-5" aria-hidden />
                </button>
              )}
              <button
                type="button"
                className={styles.say}
                onClick={() => reach(next, true)}
              >
                {STEPS[next].button}
              </button>
            </div>
          )}
        </section>
        <div className={styles.buttons}>
          {way && (
            <a
              href={way}
              target="_blank"
              rel="noreferrer"
              className={styles.main}
              data-dark
            >
              Directions
            </a>
          )}
          {ride && (
            <OpenPlan id={ride.id} className={styles.main}>
              {ticket ? "Ticket" : "The plan"}
            </OpenPlan>
          )}
          {!way && !ride && (
            <Link href={back} className={styles.main} data-dark>
              Done
            </Link>
          )}
        </div>
      </div>
    </>
  );
}

/** Someone's look for the day, down to the waist. */
export function TomorrowsLook({ leaver }: { leaver: Leaver }) {
  return (
    <>
      <span className={styles.lookPicture} aria-hidden>
        <OutfitFigure
          pieces={leaver.pieces}
          label=""
          styling={leaver.styling}
          figure={leaver.figure}
        />
      </span>
      <span className={styles.tileName}>{leaver.name}’s outfit</span>
    </>
  );
}

/**
 * What only shows once they are outside, fetched while they still go through
 * the rooms: by the time everything is in, the signal may be gone.
 */
export function ReadyOutside({
  building,
  snow,
  dark,
  bags,
  ride,
}: {
  building: BuildingName;
  snow: boolean;
  dark: boolean;
  bags: StandingBag[];
  ride: Activity | null;
}) {
  const { day, snow: snowy, lights } = BUILDINGS[building];
  const whole = new Set([
    snow ? snowy : day,
    ...(dark && lights ? [lights] : []),
    ...bags.map((bag) => bagDrawing(bag).picture),
  ]);
  return (
    <div hidden>
      {[...whole].map((picture) => (
        <Image
          key={picture.src}
          src={picture}
          alt=""
          loading="eager"
          unoptimized
        />
      ))}
      {ride && <Image src={planObject(ride)} alt="" loading="eager" />}
    </div>
  );
}

/** The place from outside, with them and every bag in front of it. */
function Outside({
  building,
  snow,
  dark,
  leavers,
  bags,
}: {
  building: BuildingName;
  snow: boolean;
  dark: boolean;
  leavers: Leaver[];
  bags: StandingBag[];
}) {
  const { day, snow: snowy, lights } = BUILDINGS[building];
  const standing = bags.map((bag) => ({
    bag,
    tall: standingHeight(bag.kind, 100) / 100,
  }));
  // How wide they are side by side, in heights of a carry-on.
  const wide = standing.reduce(
    (sum, { bag, tall }) => sum + bagDrawing(bag).shape * tall,
    0,
  );
  return (
    <div className={styles.outside}>
      <div
        className={styles.building}
        data-alone={leavers.length === 0 ? "" : undefined}
      >
        <Image src={snow ? snowy : day} alt="" priority unoptimized />
        {dark && lights && <Image src={lights} alt="" unoptimized />}
      </div>
      {leavers.length > 0 && (
        <div className={styles.people}>
          {leavers.map(({ id, name, figure, pieces, styling }) => (
            <OutfitFigure
              key={id}
              pieces={pieces}
              label={`${name}, ready to go`}
              styling={styling}
              figure={figure}
            />
          ))}
        </div>
      )}
      <ul
        className={styles.bags}
        aria-label="Your bags"
        style={{ "--wide": Math.max(wide, 1) } as CSSProperties}
      >
        {standing.map(({ bag, tall }) => (
          <li key={bag.id}>
            <BagPicture bag={bag} height={`calc(var(--unit) * ${tall})`} />
            <span className="sr-only">{bag.name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
