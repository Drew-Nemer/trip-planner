import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import { detailsOf } from "@/features/packing/details";
import { artFor } from "@/features/packing/room/thing-art";
import { type Answer, type CheckedThing, isGone } from "./check";
import styles from "./leaving.module.css";
import { type Pile, pilesOf } from "./piles";

/** "in the bag", for a thing that needs no more looking for. */
function whereItIs(answer: Answer): string | null {
  if (answer === "out") return null;
  if (answer === "used_up") return "used up";
  return isGone(answer) ? "not coming" : "in the bag";
}

/** "for Mom", as it is said. */
const whom = (name: string | undefined) =>
  name && `for ${/^(us|me)$/i.test(name) ? name.toLowerCase() : name}`;

/** What a tile says under its name. */
function under({ things }: Pile): string | undefined {
  const [{ item, answer }] = things;
  if (things.length === 1) {
    return whereItIs(answer) ?? whom(detailsOf(item).for);
  }
  const out = things.filter((thing) => thing.answer === "out").length;
  if (out === 0) return "in the bag";
  return out === things.length ? `${out} things` : `${out} left`;
}

/**
 * One row under the house for what is not in a room: souvenirs, what stays
 * out until morning, or what was just put in from the opened room. A tap
 * puts a thing in the bag, and another takes it out.
 */
export function Shelf({
  title,
  label,
  first,
  things,
  names,
  empty,
  add,
  onTap,
  onAdd,
}: {
  title?: string;
  /** What the row is, for someone who cannot see where it stands. */
  label: string;
  first?: ReactNode;
  things: CheckedThing[];
  names: Map<string, string>;
  /** Said while there is nothing on it. */
  empty: string;
  /** What its button adds. */
  add: string;
  /** One thing, or the few of a kind that share a tile. */
  onTap: (things: CheckedThing[]) => void;
  onAdd: () => void;
}) {
  return (
    <section className={styles.shelf} aria-label={title ?? label}>
      {title && <h2>{title}</h2>}
      <div className={styles.tiles}>
        {first || things.length > 0 ? (
          <ul>
            {first && <li>{first}</li>}
            {pilesOf(things, names).map((pile) => {
              const isIn = pile.things.every(({ answer }) => answer !== "out");
              const small = under(pile);
              return (
                <li key={pile.key}>
                  <button
                    type="button"
                    aria-pressed={isIn}
                    data-in={isIn ? "" : undefined}
                    className={styles.tile}
                    onClick={() => onTap(pile.things)}
                  >
                    <span className={styles.tilePicture} aria-hidden>
                      {artFor(pile.things[0].item).picture}
                    </span>
                    <span className={styles.tileName}>{pile.name}</span>
                    {small && <small>{small}</small>}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className={styles.none}>{empty}</p>
        )}
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label={`Add ${add === "Add" ? "something" : "a souvenir"}`}
          className={`${styles.tile} ${styles.add}`}
          onClick={onAdd}
        >
          <span className={styles.dashed} aria-hidden>
            <Plus className="size-5" />
          </span>
          {add}
        </button>
      </div>
    </section>
  );
}
