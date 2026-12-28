import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { iconFor, SLOT_ICONS } from "@/components/icons";
import { Letter, NamePlate } from "@/components/kit/day";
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
import lockClosed from "../room/pictures/lock-closed.webp";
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
const isBare = ({ outfit }: Stand) => !outfit?.pieces.length;

/** The room its name takes on the plate, in letters: see `fit.ts`. */
const sizes = (stand: Stand, figures = 1, locked = false) =>
  ({
    // The lock takes the room of about two.
    "--letters": letters(stand.name) + (locked ? 2 : 0),
    "--figures": figures,
  }) as CSSProperties;

/**
 * Nothing to wear yet: an empty hanger on a short rail, and under it what the
 * look is for.
 */
const Hanger = ({ object }: { object: StaticImageData | null }) => (
  <>
    <span className={styles.rod} />
    <svg
      viewBox="0 0 60 36"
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
        d="M30 19C22 20 14 27 5 31.5Q3 33.5 6 33.5H54Q57 33.5 55 31.5C46 27 38 20 30 19Z"
        stroke="#7c4a2e"
        strokeWidth="3.4"
      />
    </svg>
    {object && <Image src={object} alt="" className={styles.subject} />}
  </>
);

/** What is still to pack, as itself. With more than one, how many as well. */
function ToPack({ pieces }: { pieces: PackingItem[] }) {
  const missing = pieces.filter((piece) => !piece.packed);
  const [first] = missing;
  if (!first) return null;
  const slot = slotFor(first);
  const Icon = iconFor(first.name, SLOT_ICONS[slot]);
  return (
    <span className={styles.missing} aria-hidden>
      <PiecePicture
        name={first.name}
        slot={slot}
        changes={first.look}
        size={27}
        fallback={<Icon className="size-6" />}
      />
      {missing.length > 1 && (
        <span className={styles.howMany}>{missing.length}</span>
      )}
    </span>
  );
}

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
  /** Words beside the figure, where there is room for them. */
  told?: ReactNode;
}) {
  const front = shownChoice(outfit) - 1;
  const several = outfit.looks.length > 1;
  // Started, with nothing on yet: the same hanger as a plan without a look.
  const bare = isBare(stand);
  const locked = isLocked(outfit);
  // The one that counts first, then the others in order behind it.
  const order = [
    front,
    ...outfit.looks.keys().filter((choice) => choice !== front),
  ];
  return (
    <li
      className={styles.stand}
      style={sizes(stand, outfit.looks.length, locked)}
      data-look={`outfit-${outfit.id}`}
      data-plan={stand.plan?.id}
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
        {!locked && <ToPack pieces={outfit.pieces} />}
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
      <Plate name={stand.name} empty={bare} locked={locked} />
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
      <Plate name={stand.name} empty />
    </li>
  );
}
