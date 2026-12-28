"use client";

import { type ReactNode, useOptimistic, useTransition } from "react";
import { saved } from "@/components/save-failed";
import {
  BUILDS_OFFERED,
  HAIR_STYLES,
  HAIR_TONES,
  hairName,
  lookFor,
  SKIN_TONES,
} from "@/features/outfits/croquis/croquis";
import { CroquisFigure } from "@/features/outfits/croquis/croquis-figure";
import type { Person } from "@/lib/database.types";
import { type Figure, figureOf } from "./avatar";

/** Plain clothes, so the figure's shape and hair are what you look at. */
const BASICS = [
  lookFor("white tee", "top"),
  lookFor("blue jeans", "bottom"),
].filter((look) => look !== null);
const HAIR_TONE_NAMES = [
  "Black",
  "Brown",
  "Auburn",
  "Blonde",
  "Platinum",
  "Grey",
];
const capitalized = (word: string) => word[0].toUpperCase() + word.slice(1);

function Choices({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="field-label">{label}</legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

function Swatch({
  color,
  name,
  chosen,
  onChoose,
}: {
  color: string;
  name: string;
  chosen: boolean;
  onChoose: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={name}
      aria-pressed={chosen}
      className={`size-10 cursor-pointer rounded-full border border-black/15 ${
        chosen ? "ring-2 ring-ink ring-offset-2 ring-offset-card" : ""
      }`}
      style={{ backgroundColor: color }}
      onClick={onChoose}
    />
  );
}

/**
 * Picks how a person's figure is drawn. Each tap shows on the figure at once
 * and saves by itself; nothing here has to be filled in.
 */
export function FigurePicker({
  name,
  avatar,
  onChange,
}: {
  name: string;
  avatar: Person["avatar"];
  onChange: (figure: Figure) => Promise<unknown>;
}) {
  const [figure, show] = useOptimistic(figureOf(avatar));
  const [, startTransition] = useTransition();
  const choose = (change: Partial<Figure>) =>
    startTransition(async () => {
      const next = { ...figure, ...change };
      show(next);
      await saved(() => onChange(next));
    });
  const skin = figure.skin ?? SKIN_TONES[0];
  const build = figure.build ?? "regular";

  return (
    <div className="flex gap-4">
      <CroquisFigure
        looks={BASICS}
        label={`${name}’s figure`}
        className="stage h-72 w-auto shrink-0 self-start rounded-2xl"
        {...figure}
      />
      <div className="min-w-0 flex-1 space-y-4">
        <Choices label="Skin">
          {SKIN_TONES.map((tone, index) => (
            <Swatch
              key={tone}
              color={tone}
              name={`Skin tone ${index + 1} of ${SKIN_TONES.length}`}
              chosen={tone === skin}
              onChoose={() => choose({ skin: tone })}
            />
          ))}
        </Choices>
        <Choices label="Build">
          {BUILDS_OFFERED.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={value === build}
              className={`chip cursor-pointer ${value === build ? "chip-on" : ""}`}
              onClick={() => choose({ build: value })}
            >
              {capitalized(value)}
            </button>
          ))}
        </Choices>
        <Choices label="Usual hair">
          {HAIR_STYLES.map((style) => (
            <button
              key={style}
              type="button"
              aria-pressed={style === figure.hair.style}
              className={`chip cursor-pointer ${
                style === figure.hair.style ? "chip-on" : ""
              }`}
              onClick={() => choose({ hair: { ...figure.hair, style } })}
            >
              {hairName(style)}
            </button>
          ))}
        </Choices>
        <Choices label="Hair color">
          {HAIR_TONES.map((tone, index) => (
            <Swatch
              key={tone}
              color={tone}
              name={`${HAIR_TONE_NAMES[index] ?? "Hair color"} hair`}
              chosen={tone === figure.hair.color}
              onChoose={() => choose({ hair: { ...figure.hair, color: tone } })}
            />
          ))}
        </Choices>
        <p className="text-xs text-muted-foreground">
          For one outfit with different hair, write it in that outfit’s styling
          note, like “blonde bob wig”.
        </p>
      </div>
    </div>
  );
}
