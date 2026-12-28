import { type Hair, hairName, stylingFor } from "../croquis/croquis";

// A look's hair is written in its styling note, "top knot, red lip", so it
// can be typed as well as tapped. These read and change only the hair in it.

const UNSAID = { style: "" as Hair["style"], color: "" };
const hairIn = (words: string) => stylingFor(words, UNSAID).hair;

/** The hairstyle a styling note names, if it names one. */
export const hairSaid = (note: string): Hair["style"] | null =>
  hairIn(note)?.style || null;

/** The note with this hairstyle in it, or with none: hair as she wears it. */
export function withHair(note: string, style: Hair["style"] | null): string {
  let place = -1;
  let kept = "";
  const rest = note
    .split(/\s*[,;\n]\s*/)
    .filter(Boolean)
    .filter((part, index) => {
      if (!hairIn(part)?.style) return true;
      if (place < 0) place = index;
      // "Blonde bob wig" stays a blonde wig, whatever its style is now.
      kept ||= part
        .split(/\s+/)
        .filter((word) => hairIn(`${word} hair`)?.color)
        .join(" ");
      return false;
    });
  if (style) {
    const name = hairName(style).toLowerCase();
    // "Long" could be the coat; "long hair" can't.
    const plain = hairSaid(name) === style ? name : `${name} hair`;
    if (place < 0 && rest[0]) {
      rest[0] = rest[0][0].toLowerCase() + rest[0].slice(1);
    }
    rest.splice(Math.max(place, 0), 0, kept ? `${kept} ${plain}` : plain);
  }
  const text = rest.join(", ");
  return text && text[0].toUpperCase() + text.slice(1);
}
