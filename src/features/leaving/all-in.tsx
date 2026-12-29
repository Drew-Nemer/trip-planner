import { Undo2 } from "lucide-react";
import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { type CSSProperties, useOptimistic, useTransition } from "react";
import { toast } from "@/components/kit/toast";
import { saved } from "@/components/save-failed";
import { OutfitFigure, type WornPiece } from "@/features/outfits/outfit-figure";
import {
  BUILDINGS,
  type BuildingName,
} from "@/features/pictures/building-files";
import { OpenPlan } from "@/features/plan-panel/panel-host";
import { planObject } from "@/features/plan-panel/track";
import type { Figure } from "@/features/spaces/avatar";
import type { Stamp } from "@/lib/clock";
import type { Activity } from "@/lib/database.types";
import { formatTime } from "@/lib/dates";
import { reachStep } from "./actions";
import styles from "./leaving.module.css";
import type { Leaving } from "./leavings";
import { standingBag } from "./pictures";
import { hasSetOff, type Said, STEPS, type Step, stepNow } from "./steps";
import { onTheTicket, outBy } from "./words";

/** Someone who is leaving, in what they have on. */
export type Leaver = {
  id: string;
  name: string;
  figure: Figure;
  pieces: WornPiece[];
  styling: string | null;
};

export type StandingBag = {
  id: string;
  name: string;
  kind: string;
  color: string | null;
};

/** Everyone's things are in: they are outside, with what they set off for. */
export function AllIn({
  spaceKey,
  tripId,
  leaving,
  said: saidBefore,
  now,
  ride,
  word,
  directions,
  onward,
  onStep,
  back,
  ...outside
}: Parameters<typeof Outside>[0] & {
  spaceKey: string;
  tripId: string;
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
  /** They have moved on, so what came before is no longer the last tap. */
  onStep: () => void;
  back: string;
}) {
  const { bags } = outside;
  const [said, say] = useOptimistic(
    saidBefore,
    (all: Said[], { step, reached }: { step: Step; reached: boolean }) =>
      reached && ride
        ? [...all, { plan_id: ride.id, step }]
        : all.filter((one) => one.plan_id !== ride?.id || one.step !== step),
  );
  const [, startTransition] = useTransition();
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
    const on = { day: leaving.day, planId: ride.id };
    onStep();
    startTransition(async () => {
      say({ step, reached: isReached });
      const worked = await saved(() =>
        reachStep(spaceKey, tripId, on, step, isReached),
      );
      // The row goes once they are there, and its way back with it.
      if (worked && isReached && step === "here") {
        toast("You’re there.", {
          action: { label: "Undo", onClick: () => reach(step, false) },
        });
      }
    });
  }

  const time = ride?.start_time && formatTime(ride.start_time);
  const ticket = ride && onTheTicket(ride);
  const by = outBy(leaving);
  return (
    <>
      <Outside {...outside} />
      <div className={styles.foot} data-out>
        <section className={styles.ready}>
          <div className={styles.facts}>
            <div className="min-w-0">
              <h2 className={styles.title}>
                {bags.length === 0
                  ? "Ready to go"
                  : bags.length === 1
                    ? "1 bag"
                    : `${bags.length} bags`}
              </h2>
              {by && !steps && (
                <p className="font-bold first-letter:uppercase">{by}</p>
              )}
            </div>
            {ride && (
              <>
                <p className="ml-auto min-w-0 text-right leading-5 font-extrabold">
                  <span className="line-clamp-2 first-letter:uppercase">
                    {[word, time].filter(Boolean).join(" ")}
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
                  className="h-13 w-16 shrink-0 object-contain max-[21rem]:hidden"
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
      <span className={styles.tileName}>{leaver.name}’s look</span>
    </>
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
  const standing = bags.map((bag) => ({ ...bag, ...standingBag(bag.kind) }));
  // How wide they are side by side, in heights of a suitcase.
  const wide = standing.reduce(
    (sum, { image, tall }) => sum + (image.width / image.height) * tall,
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
        style={{ "--fit": Math.max(wide * 0.36, 1) } as CSSProperties}
      >
        {standing.map(({ id, name, color, image, tall }) => (
          <li
            key={id}
            className={styles.bag}
            data-color={color ? "" : undefined}
            style={bagStyle(image, tall, color)}
          >
            <Image src={image} alt={name} unoptimized />
          </li>
        ))}
      </ul>
    </div>
  );
}

const bagStyle = (image: StaticImageData, tall: number, color: string | null) =>
  ({
    "--tall": tall,
    "--color": color ?? undefined,
    "--shape": `url(${image.src})`,
  }) as CSSProperties;
