import { Face } from "@/features/spaces/face";
import type { Activity, Person } from "@/lib/database.types";
import { goesTo, saidGoers } from "./who-goes";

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
 * Who goes to a plan, as small faces beside its name. A tap opens where that
 * is changed and changes nothing itself: whoever aims at the pencil next to
 * them must not take somebody off the plan. Somebody who stays away is pale
 * inside a dashed line, so it shows without color too.
 *
 * With nobody or one person on the trip there is nothing to pick, so nothing
 * is drawn. Without `onOpen` it only shows who went, if that wasn't everyone.
 */
export function WhoGoes({
  plan,
  people,
  onOpen,
  className = "",
}: {
  plan: Pick<Activity, "id" | "title" | "goers">;
  people: Someone[];
  onOpen?: () => void;
  className?: string;
}) {
  if (people.length < 2) return null;
  if (!onOpen) {
    return (
      <Goers plan={plan} people={people} size="size-8" className={className} />
    );
  }
  const goes = saidGoers(people)(plan);
  const going = people.filter(({ id }) => goesTo(goes, id));

  return (
    <button
      type="button"
      aria-label={`Who’s going: ${going.map(({ name }) => name).join(", ")}`}
      className={`press flex min-h-11 cursor-pointer flex-wrap items-center justify-end gap-1.5 pl-1 ${className}`}
      onClick={onOpen}
    >
      {people.map((person) => {
        const on = going.includes(person);
        return (
          <span
            key={person.id}
            className={`grid size-8.5 place-items-center rounded-full border-2 ${
              on
                ? "border-white shadow-[0_2px_6px_rgb(34_58_74/0.35)]"
                : "border-dashed border-foreground/55"
            }`}
          >
            <Face
              person={person}
              className={`size-full ${on ? "" : "opacity-35 grayscale"}`}
            />
          </span>
        );
      })}
    </button>
  );
}
