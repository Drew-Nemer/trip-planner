"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type AddChoice = {
  /** "Person", "Bag", "Pet". */
  name: string;
  picture: ReactNode;
  /** What has to be said about a new one. */
  form: ReactNode;
};

/**
 * What can be added to the household, as pictures. A tap on one asks for
 * its few details right under it, so nothing is asked before it is needed.
 */
export function AddChoices({ choices }: { choices: AddChoice[] }) {
  const [chosen, setChosen] = useState<string>();
  const form = useRef<HTMLDivElement>(null);

  // The first box is the name, and typing it is what comes next.
  useEffect(() => {
    if (chosen) form.current?.querySelector("input")?.focus();
  }, [chosen]);

  return (
    <div className="space-y-5">
      <div className="grid auto-cols-fr grid-flow-col gap-2.5">
        {choices.map(({ name, picture }) => (
          <button
            key={name}
            type="button"
            aria-pressed={name === chosen}
            className={cn(
              "press flex cursor-pointer flex-col items-center gap-2 rounded-2xl bg-secondary px-1 pt-3 pb-2.5 text-[15px] font-semibold",
              name === chosen && "ring-2 ring-foreground",
            )}
            onClick={() => setChosen(name)}
          >
            <span className="flex h-20 items-end">{picture}</span>
            {name}
          </button>
        ))}
      </div>
      {choices.map(
        (choice) =>
          choice.name === chosen && (
            <div key={choice.name} ref={form}>
              {choice.form}
            </div>
          ),
      )}
    </div>
  );
}
