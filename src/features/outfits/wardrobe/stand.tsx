import { Lock, Plus } from "lucide-react";
import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { iconFor, SLOT_ICONS } from "@/components/icons";
import { Letter, Missing, NamePlate } from "@/components/kit/day";
import { Sheet } from "@/components/sheet";
import { figureOf } from "@/features/spaces/avatar";
import type { PackingItem, Person } from "@/lib/database.types";
import { routes } from "@/lib/routes";
import { CHOICE_LETTERS, shownChoice } from "../choices";
import { PiecePicture } from "../croquis/piece-picture";
import { slotFor } from "../garments";
import { isLocked, packingState } from "../looks";
import { OutfitFigure } from "../outfit-figure";
import type { OutfitView } from "../queries";
import { letters } from "./fit";
import { timeOfStand } from "./one-day";
import type { Stand } from "./shelves";
import styles from "./wardrobe.module.css";

const worn = (pieces: PackingItem[]) =>
  pieces.map((piece) => ({
    id: piece.id,
    name: piece.name,
    slot: slotFor(piece),
    look: piece.look,
  }));

/** What a screen reader hears: "Dress Ski, 9:30 AM, all packed". */
function lookLabel(stand: Stand, outfit: OutfitView): string {
  const { left, text } = packingState(outfit);
  const choices = outfit.looks.length;
  return [
    `Dress ${stand.name}`,
    timeOfStand(stand),
    choices > 1 &&
      `${choices} choices, ${CHOICE_LETTERS[shownChoice(outfit) - 1]} counts`,
    outfit.pieces.length > 0 && left === 0 ? "all packed" : text.toLowerCase(),
  ]
    .filter(Boolean)
    .join(", ");
}

/** Whether there is nothing to wear yet: no look, or one with nothing on. */
export const isBare = ({ outfit }: Stand) => !outfit?.pieces.length;

/** The room its name takes on the plate, in letters: see `fit.ts`. */
const sizes = (stand: Stand, figures = 1) =>
  ({
    "--letters": letters(stand.name),
    "--figures": figures,
  }) as CSSProperties;

/** Where the marks go, by how much room there is beside the figure. */
const MARKS = {
  one: styles.besideOne,
  /** Choices: right of the last figure, the letters one under the other. */
  choices: styles.besideAll,
  /** With words beside it, the letters head the words, in a row. */
  told: styles.besideTold,
};

/**
 * Nothing to wear yet: an empty hanger on the rail, and under it what the
 * look is for.
 */
const Hanger = ({ object }: { object: StaticImageData | null }) => (
  <>
    <svg
      viewBox="0 0 60 34"
      className={styles.hanger}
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
        d="M4 32C14 27 22 20 30 19C38 20 46 27 56 32"
        stroke="#7c4a2e"
        strokeWidth="4.6"
      />
    </svg>
    <span className={styles.plus}>
      <Plus className="size-5" strokeWidth={2.4} aria-hidden />
    </span>
    {object && <Image src={object} alt="" className={styles.subject} />}
  </>
);

/** What is still to pack, as itself, or a small lock once she is ready. */
function State({ outfit }: { outfit: OutfitView }) {
  if (isLocked(outfit)) {
    return (
      <span className={styles.lock} aria-hidden>
        <Lock strokeWidth={2.6} />
      </span>
    );
  }
  const missing = outfit.pieces.filter((piece) => !piece.packed);
  if (missing.length === 0) return null;
  return (
    <Missing style={{ position: "static" }}>
      {missing.slice(0, 3).map((piece) => {
        const slot = slotFor(piece);
        const Icon = iconFor(piece.name, SLOT_ICONS[slot]);
        return (
          <PiecePicture
            key={piece.id}
            name={piece.name}
            slot={slot}
            changes={piece.look}
            size={20}
            fallback={<Icon className="size-5" />}
          />
        );
      })}
    </Missing>
  );
}

/**
 * One look on its shelf. The figure opens the dressing room. The plate with
 * its name opens everything else about it. A look with choices shows them
 * all, the one that counts in front.
 */
export function LookStand({
  stand,
  outfit,
  object,
  wearer,
  spaceKey,
  day,
  isDressing = false,
  told,
  details,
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
  /** Words beside the figure, where there is room for them. */
  told?: ReactNode;
  /** What the name plate opens. */
  details: ReactNode;
}) {
  const front = shownChoice(outfit) - 1;
  const several = outfit.looks.length > 1;
  // Started, with nothing on yet: the same hanger as a plan without a look.
  const bare = isBare(stand);
  // The one that counts first, then the others in order behind it.
  const order = [
    front,
    ...outfit.looks.keys().filter((choice) => choice !== front),
  ];
  return (
    <li
      id={`outfit-${outfit.id}`}
      className={styles.stand}
      style={sizes(stand, outfit.looks.length)}
      data-choices={several ? "" : undefined}
      data-told={told ? "" : undefined}
      data-dressing={isDressing ? "" : undefined}
    >
      <Link
        href={`${routes.outfit(spaceKey, outfit.trip_id, outfit.id)}${day ? `&day=${day}` : ""}`}
        aria-current={isDressing ? "page" : undefined}
        data-tour="outfit-figure"
        aria-label={lookLabel(stand, outfit)}
        className={styles.look}
      >
        {bare ? (
          <Hanger object={object} />
        ) : (
          <>
            <span className={styles.shadow} />
            {order
              .map((choice, behind) => (
                <span
                  key={choice}
                  className={styles.figure}
                  style={{
                    translate: `calc(${behind} * var(--step)) 0`,
                    scale: 1 - behind * 0.04,
                    transformOrigin: "50% 100%",
                  }}
                >
                  <OutfitFigure
                    pieces={worn(outfit.looks[choice])}
                    label={`${stand.name} outfit`}
                    styling={outfit.styling}
                    figure={wearer ? figureOf(wearer.avatar) : undefined}
                  />
                </span>
              ))
              .reverse()}
          </>
        )}
        <span
          className={`${styles.marks} ${MARKS[!several ? "one" : told ? "told" : "choices"]}`}
        >
          <State outfit={outfit} />
        </span>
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
      </Link>
      {told && <p className={styles.told}>{told}</p>}
      <span data-tour="outfit-more">
        <Sheet
          title={outfit.name}
          triggerLabel={`Pieces and details of ${stand.name}`}
          triggerClassName={styles.name}
          trigger={
            <NamePlate empty={bare} className={styles.plate}>
              {stand.name}
            </NamePlate>
          }
        >
          {details}
        </Sheet>
      </span>
    </li>
  );
}

/** A plan with nothing to wear for it yet. */
export function EmptyStand({
  stand,
  object,
  who,
  told,
  children,
}: {
  stand: Stand;
  /** The plan's picture. */
  object: StaticImageData | null;
  who: string | null;
  told?: ReactNode;
  /** What a tap opens: a new look, or one she already has. */
  children: ReactNode;
}) {
  return (
    <li
      className={styles.stand}
      data-tour="outfit-undressed"
      data-told={told ? "" : undefined}
      style={sizes(stand)}
    >
      <Sheet
        title={who ? `${who}, for ${stand.name}` : `For ${stand.name}`}
        triggerLabel={
          who
            ? `Choose what ${who} wears for ${stand.name}`
            : `Choose a look for ${stand.name}`
        }
        triggerClassName={styles.look}
        trigger={<Hanger object={object} />}
      >
        {children}
      </Sheet>
      {told && <p className={styles.told}>{told}</p>}
      <span className={`${styles.name} pointer-events-none`} aria-hidden>
        <NamePlate empty className={styles.plate}>
          {stand.name}
        </NamePlate>
      </span>
    </li>
  );
}
