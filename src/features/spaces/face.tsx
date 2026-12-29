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
