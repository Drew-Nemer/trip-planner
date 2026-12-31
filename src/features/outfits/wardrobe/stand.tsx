import { Plus } from "lucide-react";
import Image, { type StaticImageData } from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { Letter, NamePlate } from "@/components/kit/day";
import { wornPiece } from "@/features/board/stops";
import { figureOf } from "@/features/spaces/avatar";
import type { Activity, PackingItem, Person } from "@/lib/database.types";
import { routes } from "@/lib/routes";
import { CHOICE_LETTERS, shownChoice } from "../choices";
import { isLocked, packingState } from "../looks";
import { OutfitFigure } from "../outfit-figure";
import { placeAtEnd } from "../place";
import type { OutfitView } from "../queries";
import lockClosed from "../room/pictures/lock-closed.webp";
import { ToLook } from "../to-look";
import { carryId, kindOf } from "./carry";
import { HangerBox, LookLink } from "./carry-looks";
import { letters } from "./fit";
import { standId } from "./hrefs";
import { StartLook } from "./new-look";
import { timeOfStand } from "./one-day";
import type { Stand } from "./shelves";
import { StillToPack } from "./still-to-pack";
import styles from "./wardrobe.module.css";

const worn = (pieces: PackingItem[]) => pieces.map(wornPiece);

const toPack = (pieces: PackingItem[]) =>
  pieces
    .filter(({ packed }) => !packed)
    .map((piece) => ({
      ...wornPiece(piece),
      packed: false,
      packed_at: piece.packed_at,
    }));

/** What a screen reader hears: "Ski, 9:30 AM, all packed". */
function lookLabel(stand: Stand, outfit: OutfitView): string {
  const { left, text } = packingState(outfit);
  const choices = outfit.looks.length;
  return [
    stand.name,
    timeOfStand(stand),
    choices > 1 &&
      `${choices} choices, ${CHOICE_LETTERS[shownChoice(outfit) - 1]} counts`,
    outfit.pieces.length > 0 && left === 0 ? "all packed" : text.toLowerCase(),
    isLocked(outfit) && "locked",
  ]
    .filter(Boolean)
    .join(", ");
}

/** Whether there is nothing to wear yet: no look, or one with nothing on. */
export const isBare = ({ outfit }: Stand) => !outfit?.pieces.length;

/** The room its name takes on the plate, in letters: see `fit.ts`. */
const sizes = (stand: Stand, figures = 1, locked = false) =>
  ({
    // The lock takes the room of about two.
    "--letters": letters(stand.name) + (locked ? 2 : 0),
    "--figures": figures,
  }) as CSSProperties;

const HangerDrawing = () => (
  <svg
    viewBox="0 0 60 36"
    className="block w-full"
    fill="none"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path
      d="M30 19V14C30 11 35 11 35 6.5A5 5 0 0 0 25 6"
      stroke="#b98a3e"
      strokeWidth="2.6"
    />
    <path
      d="M30 19C22 20 14 27 5 31.5Q3 33.5 6 33.5H54Q57 33.5 55 31.5C46 27 38 20 30 19Z"
      stroke="#7c4a2e"
      strokeWidth="3.4"
    />
  </svg>
);

const Rod = () => <span className={styles.rod} />;

/** What a look is for, under its empty hanger. */
const Subject = ({ object }: { object: StaticImageData | null }) =>
  object && <Image src={object} alt="" className={styles.subject} />;

/**
 * Says that a tap on an empty hanger starts a look: loud for someone who wears
 * nothing yet, and only an outline beside looks that are there.
 */
const HangerPlus = ({ isFirst }: { isFirst: boolean }) => (
  <span className={styles.plus} data-first={isFirst ? "" : undefined}>
    <Plus className="size-5" strokeWidth={2.4} aria-hidden />
  </span>
);

/** Nothing to wear yet: an empty hanger on a short rail. */
const Hanger = ({
  object,
  plus,
}: {
  object: StaticImageData | null;
  plus?: ReactNode;
}) => (
  <>
    <Rod />
    <span className={styles.hanger}>
      <HangerDrawing />
      {plus}
    </span>
    <Subject object={object} />
  </>
);

/**
 * Its name on the shelf's edge, with a small lock once the look is ready. The
 * look above it is what gets tapped.
 */
const Plate = ({
  name,
  empty = false,
  locked = false,
}: {
  name: string;
  empty?: boolean;
  locked?: boolean;
}) => (
  <span className={styles.name} aria-hidden>
    <NamePlate empty={empty} className={styles.plate}>
      {locked && <Image src={lockClosed} alt="" className={styles.lock} />}
      <span className={styles.words}>{name}</span>
    </NamePlate>
  </span>
);

/**
 * One look on its shelf. A tap puts it on her, on the stage, where all of it
 * is seen and changed. A look with choices shows them all, the one that
 * counts in front.
 */
export function LookStand({
  stand,
  outfit,
  object,
  wearer,
  spaceKey,
  day,
  isDressing = false,
  isFirst = false,
  told,
}: {
  stand: Stand;
  outfit: OutfitView;
  /** What the look is for, under its hanger while nothing is on it. */
  object: StaticImageData | null;
  /** Whose wardrobe it stands in. */
  wearer: Person | null;
  spaceKey: string;
  /** The one day the wardrobe shows, to come back to. */
  day: string | null;
  /** It is the one on the stage beside the shelves. */
  isDressing?: boolean;
  /** Nothing hangs on any hanger yet: see `HangerPlus`. */
  isFirst?: boolean;
  /** Words beside the figure, where there is room for them. */
  told?: ReactNode;
}) {
  const front = shownChoice(outfit) - 1;
  const several = outfit.looks.length > 1;
  // Started, with nothing on yet: the same hanger as a plan without a look.
  const bare = isBare(stand);
  const locked = isLocked(outfit);
  const figure = (choice: number) => (
    <OutfitFigure
      pieces={worn(outfit.looks[choice])}
      label={`${stand.name} outfit`}
      styling={outfit.styling}
      figure={wearer ? figureOf(wearer.avatar) : undefined}
    />
  );
  // The other choices stand in order behind the one that counts.
  const others = [...outfit.looks.keys()].filter((choice) => choice !== front);
  return (
    <li
      className={styles.stand}
      style={sizes(stand, outfit.looks.length, locked)}
      data-look={standId({ look: outfit.id })}
      data-plan={stand.plan?.id}
      data-choices={several ? "" : undefined}
      data-told={told ? "" : undefined}
      data-dressing={isDressing ? "" : undefined}
    >
      <LookLink
        id={carryId(stand)}
        kind={kindOf(stand) ?? ""}
        hangs={bare}
        front={
          bare ? (
            <>
              <HangerDrawing />
              <HangerPlus isFirst={isFirst} />
            </>
          ) : (
            figure(front)
          )
        }
        behind={
          bare ? (
            <Rod />
          ) : (
            <>
              <span className={styles.shadow} />
              {others
                .map((choice, at) => (
                  <span
                    key={choice}
                    className={styles.figure}
                    style={{
                      translate: `calc(${at + 1} * var(--step)) 0`,
                      scale: 1 - (at + 1) * 0.04,
                      transformOrigin: "50% 100%",
                    }}
                  >
                    {figure(choice)}
                  </span>
                ))
                .reverse()}
            </>
          )
        }
        href={`${routes.outfit(spaceKey, outfit.trip_id, outfit.id)}${day ? `&day=${day}` : ""}`}
        aria-current={isDressing ? "page" : undefined}
        data-tour={bare ? "outfit-figure outfit-undressed" : "outfit-figure"}
        aria-label={lookLabel(stand, outfit)}
        className={styles.look}
      >
        {bare && <Subject object={object} />}
        {!locked && (
          <StillToPack
            spaceKey={spaceKey}
            pieces={toPack(outfit.pieces)}
            size={27}
            className={styles.missing}
            countClassName={styles.howMany}
          />
        )}
        {several && (
          <span className={styles.letters}>
            {CHOICE_LETTERS.slice(0, outfit.looks.length).map(
              (letter, choice) => (
                <Letter
                  key={letter}
                  letter={letter}
                  on={choice === front}
                  style={{ position: "static" }}
                />
              ),
            )}
          </span>
        )}
      </LookLink>
      {told && <p className={styles.told}>{told}</p>}
      <Plate name={stand.name} empty={bare} locked={locked} />
    </li>
  );
}

/** A plan with nothing to wear for it yet. */
export function EmptyStand({
  stand,
  plan,
  object,
  wearer,
  isFirst = false,
  told,
}: {
  stand: Stand;
  plan: Activity;
  /** The plan's picture. */
  object: StaticImageData | null;
  /** Whose shelf it is. */
  wearer: Person | null;
  /** Nothing hangs on any hanger yet: see `HangerPlus`. */
  isFirst?: boolean;
  told?: ReactNode;
}) {
  return (
    <HangerBox
      className={styles.stand}
      data-tour="outfit-undressed"
      stand={standId({ plan: plan.id })}
      data-plan={plan.id}
      data-told={told ? "" : undefined}
      style={sizes(stand)}
    >
      <ToLook
        plan={plan}
        worn={[]}
        wearer={wearer?.id ?? null}
        label={
          wearer
            ? `Choose what ${wearer.name} wears for ${stand.name}`
            : `Choose an outfit for ${stand.name}`
        }
        className={styles.look}
      >
        <Hanger object={object} plus={<HangerPlus isFirst={isFirst} />} />
      </ToLook>
      {told && <p className={styles.told}>{told}</p>}
      <Plate name={stand.name} empty />
    </HangerBox>
  );
}

/**
 * In a wardrobe with nothing in it and no plans to dress for: a hanger that
 * waits on the first shelf, and a plus to start with.
 */
export function FirstStand({
  day,
  wearer,
}: {
  day: string;
  wearer: Person | null;
}) {
  return (
    <li
      className={styles.stand}
      data-first
      style={{ "--letters": 14 } as CSSProperties}
    >
      <StartLook
        wornFor={{ day, place: placeAtEnd("morning", []) }}
        wearer={wearer?.id ?? null}
        label="No outfits yet. Dress the first one."
        className={styles.look}
      >
        <Hanger object={null} />
        <span className={styles.first}>
          <Plus className="size-6" strokeWidth={2.2} aria-hidden />
        </span>
      </StartLook>
      <Plate name="No outfits yet" empty />
    </li>
  );
}
