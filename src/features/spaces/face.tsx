import { CroquisFigure } from "@/features/outfits/croquis/croquis-figure";
import type { Person } from "@/lib/database.types";
import { figureOf } from "./avatar";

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

/**
 * Whose things are on the screen: their face, with the next person's behind
 * it. For inside a button or link that turns to the next, 44 by 52 pixels.
 */
export function TwoFaces({
  front,
  behind,
}: {
  front: Pick<Person, "avatar">;
  behind: Pick<Person, "avatar">;
}) {
  return (
    <>
      <Face
        person={behind}
        className="absolute top-2 right-0 size-7 opacity-80"
      />
      <Face
        person={front}
        className="absolute top-1 left-0 size-9 ring-2 ring-white"
      />
    </>
  );
}
