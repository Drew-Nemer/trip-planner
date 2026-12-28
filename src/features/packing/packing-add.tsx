"use client";

import { Check, Plus } from "lucide-react";
import { useState, useTransition } from "react";
import { PersonQuickAdd } from "@/components/person-quick-add";
import { QuickAdd } from "@/components/quick-add";
import { saved } from "@/components/save-failed";
import { Sheet } from "@/components/sheet";
import type { Person } from "@/lib/database.types";
import { STARTERS, type Starter } from "./starters";
import { suggestPacking } from "./words";

type Add = (input: string) => Promise<unknown>;

/**
 * One starter set as a panel of names. A tap adds that one thing straight
 * away, so nobody ends up with a list of things they do not own.
 */
function StarterSet({
  starter,
  listed,
  onAdd,
}: {
  starter: Starter;
  /** Names already on the list, lower case. */
  listed: Set<string>;
  onAdd: Add;
}) {
  const [added, setAdded] = useState<string[]>([]);
  const [, startTransition] = useTransition();
  const have = (name: string) =>
    listed.has(name.toLowerCase()) || added.includes(name);
  const missing = starter.items.filter((item) => !have(item.name));

  function add(names: string[]) {
    setAdded((now) => [...now, ...names]);
    startTransition(async () => {
      // A thing that did not save goes back to being offered.
      if (!(await saved(() => onAdd(names.join(", "))))) {
        setAdded((now) => now.filter((name) => !names.includes(name)));
      }
    });
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Tap what you are taking. Each one goes on the list as you tap it.
      </p>
      <ul className="flex flex-wrap gap-2">
        {starter.items.map(({ name }) =>
          have(name) ? (
            <li key={name}>
              <span className="chip border-transparent bg-brand/10 text-muted-foreground">
                <Check className="size-3.5 text-brand" aria-hidden />
                {name}
                <span className="sr-only">is on the list</span>
              </span>
            </li>
          ) : (
            <li key={name}>
              <button
                type="button"
                className="chip press cursor-pointer"
                onClick={() => add([name])}
              >
                <Plus className="size-3.5" aria-hidden />
                {name}
              </button>
            </li>
          ),
        )}
      </ul>
      {missing.length > 1 && (
        <button
          type="button"
          className="btn btn-quiet"
          onClick={() => add(missing.map((item) => item.name))}
        >
          Add all {missing.length}
        </button>
      )}
      {missing.length === 0 && (
        <p className="text-sm font-medium">All of these are on the list.</p>
      )}
    </div>
  );
}

/** The row of starter sets under the add box. */
function StarterSets({ listed, onAdd }: { listed: string[]; onAdd: Add }) {
  const names = new Set(listed);
  return (
    <ul
      aria-label="Starter sets"
      // The right edge fades out, which is what says the row slides.
      className="-mx-1 flex items-center gap-1.5 overflow-x-auto pr-8 pl-1 [mask-image:linear-gradient(to_right,black_calc(100%-2rem),transparent)] [scrollbar-width:none]"
    >
      <li aria-hidden className="label-tiny shrink-0 text-muted-foreground">
        Sets
      </li>
      {STARTERS.map((starter) => (
        <li key={starter.key} className="shrink-0">
          <Sheet
            title={starter.label}
            trigger={starter.label}
            triggerClassName="label-tiny press cursor-pointer rounded-full border border-border px-3 py-2 text-muted-foreground hover:text-foreground"
          >
            <StarterSet starter={starter} listed={names} onAdd={onAdd} />
          </Sheet>
        </li>
      ))}
    </ul>
  );
}

/**
 * The add box at the top of the packing list: type and press Enter, tap a
 * guess while typing, or open a starter set and tap what is coming.
 */
export function PackingAdd({
  people,
  defaultPersonId,
  listed,
  onAdd,
}: {
  people: Person[];
  defaultPersonId: string | null;
  /** Names already on the list, lower case. */
  listed: string[];
  onAdd: (personId: string | null, input: string) => Promise<unknown>;
}) {
  return (
    <PersonQuickAdd
      people={people}
      defaultPersonId={defaultPersonId}
      offerEach
      onAdd={onAdd}
      label="Add things to pack"
      placeholder="Socks, charger…"
      suggest={suggestPacking}
      below={(personId) => (
        <StarterSets
          listed={listed}
          onAdd={(input) => onAdd(personId, input)}
        />
      )}
    />
  );
}

/** The add row at the end of a bag, with the same guesses while typing. */
export function BagAdd({ bag, onAdd }: { bag: string; onAdd: Add }) {
  return (
    <QuickAdd
      onAdd={onAdd}
      label={`Add to ${bag}`}
      placeholder={`Add to ${bag}`}
      suggest={suggestPacking}
    />
  );
}
