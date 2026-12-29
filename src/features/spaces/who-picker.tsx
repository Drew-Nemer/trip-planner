import { Users } from "lucide-react";
import type { ReactNode } from "react";
import { CroquisFigure } from "@/features/outfits/croquis/croquis-figure";
import type { Person } from "@/lib/database.types";
import { figureOf } from "./avatar";

/**
 * Who something is for, picked by face, in place of a drop-down list. It is a
 * set of radio buttons, so a form sends it like any other field and the arrow
 * keys move through it. The chosen face wears an ink ring.
 */
export function WhoPicker({
  people,
  name = "person_id",
  label = "Who",
  value,
  nobody,
}: {
  people: Pick<Person, "id" | "name" | "avatar">[];
  /** The field's name in the form. */
  name?: string;
  label?: string;
  /** The id of whoever has it now, or null for nobody in particular. */
  value: string | null;
  /** What nobody in particular is called here: "Anyone", "Shared". */
  nobody?: string;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="field-label">{label}</legend>
      <div className="-mx-1 flex gap-1 overflow-x-auto px-1 py-1 [scrollbar-width:none]">
        {nobody && (
          <Choice name={name} value="" chosen={!value} caption={nobody}>
            <span className="grid size-full place-items-center rounded-full bg-secondary">
              <Users className="size-5" aria-hidden />
            </span>
          </Choice>
        )}
        {people.map((person) => (
          <Choice
            key={person.id}
            name={name}
            value={person.id}
            chosen={person.id === value}
            caption={person.name}
          >
            <Face person={person} className="size-full" />
          </Choice>
        ))}
      </div>
    </fieldset>
  );
}

/** Someone's drawn face in a circle. Their name has to stand beside it. */
export function Face({
  person,
  className = "size-7",
}: {
  person: Pick<Person, "avatar">;
  className?: string;
}) {
  return (
    <CroquisFigure
      looks={[]}
      label=""
      crop="face"
      className={`stage shrink-0 rounded-full ${className}`}
      {...figureOf(person.avatar)}
    />
  );
}

function Choice({
  name,
  value,
  chosen,
  caption,
  children,
}: {
  name: string;
  value: string;
  chosen: boolean;
  caption: string;
  children: ReactNode;
}) {
  return (
    <label className="group flex w-16 shrink-0 cursor-pointer flex-col items-center gap-1.5">
      <input
        type="radio"
        name={name}
        value={value}
        defaultChecked={chosen}
        className="peer sr-only"
      />
      <span className="size-12 rounded-full ring-foreground ring-offset-2 ring-offset-paper transition-shadow peer-checked:ring-2 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-ring">
        {children}
      </span>
      <span className="as-typed w-full truncate text-center text-xs peer-checked:font-bold">
        {caption}
      </span>
    </label>
  );
}
