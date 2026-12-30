// The colors a person, a bag or a piece can be given. They are the same
// soft tints the icons wear. Red and teal are left out on purpose, because
// across the app red means "still to do" and teal means "done".

export type Swatch = {
  value: string;
  /** Said by a screen reader, and shown in the tooltip. */
  label: string;
  /** The theme class that carries the color, from the icon set's tints. */
  tint: string;
};

export const SWATCHES: Swatch[] = [
  { value: "indigo", label: "Indigo", tint: "tint-indigo-600" },
  { value: "blue", label: "Blue", tint: "tint-blue-600" },
  { value: "sky", label: "Sky", tint: "tint-sky-600" },
  { value: "cyan", label: "Aqua", tint: "tint-cyan-600" },
  { value: "emerald", label: "Green", tint: "tint-emerald-600" },
  { value: "lime", label: "Lime", tint: "tint-lime-600" },
  { value: "amber", label: "Amber", tint: "tint-amber-600" },
  { value: "orange", label: "Orange", tint: "tint-orange-600" },
  { value: "pink", label: "Pink", tint: "tint-pink-600" },
  { value: "violet", label: "Violet", tint: "tint-violet-600" },
  { value: "stone", label: "Stone", tint: "tint-stone-500" },
];

/** The tint class for a saved color, or a quiet gray for one not known. */
export function tintFor(value: string | null | undefined): string {
  return (
    SWATCHES.find((swatch) => swatch.value === value)?.tint ?? "tint-stone-500"
  );
}
