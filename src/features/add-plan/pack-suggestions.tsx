"use client";

import { guessCategory } from "@/features/packing/categories";
import { lastThing } from "@/features/packing/last-thing";
import { Drawn } from "@/features/packing/room/drawn";
import { suggestPacking } from "@/features/packing/words";

/** What nearly every trip needs, and what is forgotten most. */
const USUAL = [
  "Phone charger",
  "Toothbrush",
  "Sunglasses",
  "Water bottle",
  "Headphones",
  "Sunscreen",
  "Underwear",
  "Pajamas",
  "Medication",
  "Umbrella",
];
const ROOM = 4;

/** Things that go on the list with one tap, by what is being typed. */
export default function PackSuggestions({
  text,
  listed,
  onPick,
}: {
  text: string;
  listed: string[];
  onPick: (line: string) => void;
}) {
  const { before, typed } = lastThing(text);
  const have = new Set(listed.map((name) => name.toLowerCase()));
  const offered = (typed.trim() ? suggestPacking(typed) : USUAL)
    .filter((name) => !have.has(name.toLowerCase()))
    .slice(0, ROOM);
  if (offered.length === 0) return null;
  return (
    <ul className="grid grid-cols-4 gap-1.5" aria-label="Add with one tap">
      {offered.map((name) => (
        <li key={name} className="min-w-0">
          <button
            type="button"
            aria-label={`Pack ${name}`}
            onClick={() => onPick(before + name)}
            className="press flex w-full cursor-pointer flex-col items-center gap-0.5 rounded-2xl py-1 text-center text-[0.8125rem] leading-4 font-semibold hover:bg-accent"
          >
            <span className="grid h-12 place-items-center" aria-hidden>
              <Drawn
                item={{
                  name,
                  category: guessCategory(name),
                  look: null,
                  slot: null,
                }}
              />
            </span>
            <span className="line-clamp-2 min-h-8">{name}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
