"use client";

import { CroquisFigure } from "@/features/outfits/croquis/croquis-figure";
import type { Person } from "@/lib/database.types";
import { figureOf } from "./avatar";

type Someone = Pick<Person, "id" | "name" | "avatar">;

/**
 * Whose something is, or who does it: a tap on a face does it. For a small
 * panel, which has nothing to save.
 */
export function Whose({
  people,
  value,
  label,
  nobody,
  onPick,
}: {
  people: Someone[];
  /** The id of whoever has it now, or null for nobody in particular. */
  value: string | null;
  /** What is chosen, read aloud: "Whose". */
  label: string;
  /** What nobody in particular is called here: "Both", "Anyone". */
  nobody: string;
  onPick: (person: string | null) => void;
}) {
  return (
    <fieldset className="mt-3 flex flex-wrap gap-1.5">
      <legend className="sr-only">{label}</legend>
      {people.map((person) => (
        <Faces
          key={person.id}
          of={[person]}
          name={person.name}
          chosen={value === person.id}
          onPick={() => onPick(person.id)}
        />
      ))}
      <Faces
        of={people.slice(0, 2)}
        name={nobody}
        chosen={value === null}
        onPick={() => onPick(null)}
      />
    </fieldset>
  );
}

function Faces({
  of,
  name,
  chosen,
  onPick,
}: {
  of: Someone[];
  name: string;
  chosen: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={chosen}
      className="press flex h-14 max-w-full flex-auto cursor-pointer items-center justify-center gap-1.5 rounded-[18px] bg-white/70 px-1.5 aria-pressed:bg-white aria-pressed:outline-[2.5px] aria-pressed:outline-foreground"
      onClick={onPick}
    >
      <span className="flex shrink-0 -space-x-4">
        {of.map((person) => (
          <CroquisFigure
            key={person.id}
            looks={[]}
            label=""
            crop="face"
            className="stage size-9 rounded-xl"
            {...figureOf(person.avatar)}
          />
        ))}
      </span>
      <span className="as-typed min-w-0 truncate font-bold">{name}</span>
    </button>
  );
}
