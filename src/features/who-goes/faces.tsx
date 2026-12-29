import type { GoersOf } from "@/features/itinerary/goers";
import { Face } from "@/features/spaces/who-picker";
import type { Activity, Person } from "@/lib/database.types";
import { afterTap, goesTo, saidGoers } from "./who-goes";

/** Said when the last one going is tapped. */
const LAST = "Someone has to go. If nobody does, skip or delete the plan.";

type Someone = Pick<Person, "id" | "name" | "avatar">;

/**
 * Who goes to a plan, where a day or a calendar lists it. It says nothing
 * while everyone does, which is nearly always. Small enough to sit in a line
 * of words.
 */
export function Goers({
  plan,
  people,
  size = "size-[1.125rem]",
  className = "",
}: {
  plan: Pick<Activity, "id" | "title" | "goers">;
  people: Someone[];
  size?: string;
  className?: string;
}) {
  const goers = saidGoers(people)(plan);
  const going = people.filter(({ id }) => goesTo(goers, id));
  if (going.length === people.length) return null;
  return (
    <span
      className={`inline-flex shrink-0 -space-x-1 align-[-0.2em] ${className}`}
    >
      {going.map((person) => (
        <span key={person.id} title={person.name}>
          <span className="sr-only">For {person.name}. </span>
          <Face person={person} className={`block ${size}`} />
        </span>
      ))}
    </span>
  );
}

/**
 * Who goes to a plan, as small faces to tap. Everyone does until a tap takes
 * someone off, and the next tap puts them back. Nobody is ever asked. Somebody
 * who stays away is pale inside a dashed line, so it shows without color too.
 *
 * With nobody or one person on the trip there is nothing to pick, so nothing
 * is drawn. Without `onChange` it only shows who went, if that wasn't everyone.
 */
export function WhoGoes({
  plan,
  people,
  goersOf,
  onChange,
  onLast,
  className = "",
}: {
  plan: Pick<Activity, "id" | "title" | "goers">;
  people: Someone[];
  /** From `goersIn`, as the checks use it. */
  goersOf: GoersOf;
  /** Keeps the new answer. `words` say what happened, for the notice. */
  onChange?: (words: string, goers: string[] | null) => void;
  /** Says why a tap changed nothing. */
  onLast?: (words: string) => void;
  className?: string;
}) {
  if (people.length < 2) return null;
  if (!onChange) {
    return (
      <Goers plan={plan} people={people} size="size-8" className={className} />
    );
  }
  const goes = saidGoers(people)(plan);

  return (
    // biome-ignore lint/a11y/useSemanticElements: these are buttons, not fields
    <div
      role="group"
      aria-label="Who’s going"
      className={`flex flex-wrap justify-end ${className}`}
    >
      {people.map((person) => {
        const on = goesTo(goes, person.id);
        return (
          <button
            key={person.id}
            type="button"
            aria-pressed={on}
            aria-label={person.name}
            title={
              on ? `${person.name} is going` : `${person.name} isn’t going`
            }
            className="press grid h-11 w-10 cursor-pointer place-items-center rounded-full"
            onClick={() => {
              const next = afterTap(plan, people, goersOf, person.id);
              if (next === undefined) return onLast?.(LAST);
              onChange(
                on ? `${person.name} isn’t going` : `${person.name} is going`,
                next,
              );
            }}
          >
            <span
              className={`grid size-8.5 place-items-center rounded-full border-2 ${
                on
                  ? "border-white shadow-[0_2px_6px_rgb(34_58_74/0.35)]"
                  : "border-dashed border-foreground/55"
              }`}
            >
              <Face
                person={person}
                className={`size-full transition-opacity ${on ? "" : "opacity-35 grayscale"}`}
              />
            </span>
          </button>
        );
      })}
    </div>
  );
}
