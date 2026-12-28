import { Plus } from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Letter, NamePlate, Tick, ToPack } from "@/components/kit/day";
import { Sheet } from "@/components/sheet";
import { figureOf } from "@/features/spaces/avatar";
import type { PackingItem, Person } from "@/lib/database.types";
import { routes } from "@/lib/routes";
import { CHOICE_LETTERS, shownChoice } from "../choices";
import { slotFor } from "../garments";
import { GhostFigure } from "../ghost-figure";
import { packingState } from "../looks";
import { OutfitFigure } from "../outfit-figure";
import type { OutfitView } from "../queries";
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

/** Where the tick, the tag and the letters go, by how much room there is. */
const MARKS = {
  one: {
    packed: { left: 74, top: 12 },
    toPack: { left: 56, right: "auto", top: 10 },
    letter: () => ({}),
  },
  /** Choices: the letters one under the other, right of the last figure. */
  choices: {
    packed: { right: 2, top: 10 },
    toPack: { right: -8, top: 8 },
    letter: (at: number) => ({ left: "auto", right: 1, top: 36 + at * 26 }),
  },
  /** With words beside it, they head the words, in a row. */
  told: {
    packed: { left: "calc(100% + 4px)", top: 10 },
    toPack: { left: "calc(100% + 4px)", right: "auto", top: 10 },
    letter: (at: number) => ({
      left: `calc(100% + ${4 + at * 26}px)`,
      top: 37,
    }),
  },
};

/** Nothing to wear yet: a dashed figure with a plus. */
const Dashed = () => (
  <>
    <GhostFigure className={`${styles.figure} ${styles.dashed}`} />
    <span className={styles.plus}>
      <Plus className="size-5" strokeWidth={2.4} aria-hidden />
    </span>
  </>
);

/**
 * One look on its shelf. The figure opens the dressing room. The plate with
 * its name opens everything else about it. A look with choices shows them
 * all, the one that counts in front.
 */
export function LookStand({
  stand,
  outfit,
  wearer,
  spaceKey,
  isDressing = false,
  told,
  details,
}: {
  stand: Stand;
  outfit: OutfitView;
  /** Whose wardrobe it stands in. */
  wearer: Person | null;
  spaceKey: string;
  /** It is the one in the dressing room next to the wardrobe. */
  isDressing?: boolean;
  /** Words beside the figure, where there is room for them. */
  told?: ReactNode;
  /** What the name plate opens. */
  details: ReactNode;
}) {
  const { left } = packingState(outfit);
  const front = shownChoice(outfit) - 1;
  const several = outfit.looks.length > 1;
  // Started, with nothing on yet: the same dashes as a plan without a look.
  const isBare = outfit.pieces.length === 0;
  const marks = MARKS[!several ? "one" : told ? "told" : "choices"];
  // The one that counts first, then the others in order behind it.
  const order = [
    front,
    ...outfit.looks.keys().filter((choice) => choice !== front),
  ];
  return (
    <li
      id={`outfit-${outfit.id}`}
      className={styles.stand}
      style={{ "--figures": outfit.looks.length } as CSSProperties}
      data-choices={several ? "" : undefined}
      data-told={told ? "" : undefined}
      data-dressing={isDressing ? "" : undefined}
    >
      <Link
        href={routes.outfit(spaceKey, outfit.trip_id, outfit.id)}
        aria-current={isDressing ? "page" : undefined}
        data-tour="outfit-figure"
        aria-label={lookLabel(stand, outfit)}
        className={styles.look}
      >
        {isBare ? (
          <Dashed />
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
        {left > 0 ? (
          <ToPack count={left} style={marks.toPack} />
        ) : (
          outfit.pieces.length > 0 && <Tick style={marks.packed} />
        )}
        {several &&
          CHOICE_LETTERS.slice(0, outfit.looks.length).map((letter, choice) => (
            <Letter
              key={letter}
              letter={letter}
              on={choice === front}
              style={marks.letter(choice)}
            />
          ))}
      </Link>
      {told && <p className={styles.told}>{told}</p>}
      <span data-tour="outfit-more">
        <Sheet
          title={outfit.name}
          triggerLabel={`Pieces and details of ${stand.name}`}
          triggerClassName={styles.name}
          trigger={<NamePlate empty={isBare}>{stand.name}</NamePlate>}
        >
          {details}
        </Sheet>
      </span>
    </li>
  );
}

/** A plan with nothing to wear for it yet: a dashed figure with a plus. */
export function EmptyStand({
  stand,
  who,
  told,
  children,
}: {
  stand: Stand;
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
    >
      <Sheet
        title={who ? `${who}, for ${stand.name}` : `For ${stand.name}`}
        triggerLabel={
          who
            ? `Choose what ${who} wears for ${stand.name}`
            : `Choose a look for ${stand.name}`
        }
        triggerClassName={styles.look}
        trigger={<Dashed />}
      >
        {children}
      </Sheet>
      {told && <p className={styles.told}>{told}</p>}
      <span className={`${styles.name} pointer-events-none`} aria-hidden>
        <NamePlate empty>{stand.name}</NamePlate>
      </span>
    </li>
  );
}
