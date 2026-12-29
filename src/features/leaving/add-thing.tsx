"use client";

import { usePathname } from "next/navigation";
import { type ReactNode, useId, useRef, useState, useTransition } from "react";
import { SheetPanel } from "@/components/sheet";
import { useKeptLine } from "@/components/use-kept";

/** What people mostly bring back, for one tap. */
const SOUVENIRS = [
  "Mug",
  "Magnet",
  "Postcard",
  "Chocolates",
  "T-shirt",
  "Ornament",
];

export type NewThing = {
  text: string;
  as: "souvenir" | "morning" | "spot";
  /** Who a souvenir is for. */
  whom?: string;
  /** The bag it is in already. */
  bagId?: string;
};

/** A few words to tap instead of typing. One can be on, or none. */
function Chips({
  label,
  choices,
  chosen,
  onChoose,
}: {
  label: string;
  choices: { key: string; name: string }[];
  chosen: string | null;
  onChoose: (key: string | null) => void;
}) {
  if (choices.length === 0) return null;
  return (
    <fieldset>
      <legend className="field-label">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {choices.map(({ key, name }) => (
          <button
            key={key}
            type="button"
            aria-pressed={key === chosen}
            className={`chip press min-h-11 cursor-pointer px-4 ${key === chosen ? "chip-on" : ""}`}
            onClick={() => onChoose(key === chosen ? null : key)}
          >
            {name}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * Adds something in one step while leaving. A name is enough; who it is for
 * can be typed with it, as in "Mug for Mom", or tapped.
 */
export function AddThing({
  title,
  kinds,
  whoFor,
  bags,
  onAdd,
  onClose,
}: {
  title: string;
  /** What it can be, the likeliest first. With one, nothing is asked. */
  kinds: NewThing["as"][];
  /** Who gifts are likely for, by name. */
  whoFor: string[];
  bags: { id: string; name: string }[];
  /** Resolves to whether it was saved. */
  onAdd: (thing: NewThing) => Promise<boolean>;
  onClose: () => void;
}): ReactNode {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const pathname = usePathname();
  const [part] = useState(`line-${pathname} ${title}`);
  const [text, setText] = useKeptLine(part);
  const [as, setAs] = useState(kinds[0]);
  const [whom, setWhom] = useState<string | null>(null);
  const [bagId, setBagId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const souvenir = as === "souvenir";

  return (
    <SheetPanel title={title} onClose={onClose}>
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (!text.trim()) return input.current?.focus();
          // It stays open until it is saved, so nothing typed is lost.
          startTransition(async () => {
            const added = await onAdd({
              text: text.trim(),
              as,
              whom: (souvenir && whom) || undefined,
              bagId: (souvenir && bagId) || undefined,
            });
            if (!added) return;
            setText("");
            onClose();
          });
        }}
        onReset={() => setText("")}
      >
        {kinds.length > 1 && (
          <Chips
            label="What is it"
            choices={[
              { key: "morning", name: "Needed in the morning" },
              { key: "souvenir", name: "Souvenir" },
            ]}
            chosen={as}
            onChoose={(key) => key && setAs(key as NewThing["as"])}
          />
        )}
        <div>
          <label htmlFor={id} className="field-label">
            Name
          </label>
          <input
            ref={(element) => {
              // Where a dialog puts the cursor when it opens.
              element?.setAttribute("autofocus", "");
              input.current = element;
            }}
            id={id}
            value={text}
            onChange={(event) => setText(event.target.value)}
            className="input"
            placeholder={souvenir ? "Mug for Mom" : "Phone charger"}
            enterKeyHint="done"
            autoComplete="off"
            maxLength={300}
          />
          {souvenir && (
            <div className="mt-2.5 flex flex-wrap gap-2">
              {SOUVENIRS.map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={text === name}
                  className={`chip press min-h-11 cursor-pointer px-4 ${text === name ? "chip-on" : ""}`}
                  onClick={() => setText(name)}
                >
                  {name}
                </button>
              ))}
            </div>
          )}
        </div>
        {souvenir && (
          <>
            <Chips
              label="Who it’s for"
              choices={whoFor.map((name) => ({ key: name, name }))}
              chosen={whom}
              onChoose={setWhom}
            />
            <Chips
              label="In a bag already?"
              choices={bags.map(({ id, name }) => ({ key: id, name }))}
              chosen={bagId}
              onChoose={setBagId}
            />
          </>
        )}
        <button
          type="submit"
          className="btn btn-primary min-h-13 w-full"
          disabled={pending}
        >
          {pending ? "Adding…" : "Add"}
        </button>
      </form>
    </SheetPanel>
  );
}
