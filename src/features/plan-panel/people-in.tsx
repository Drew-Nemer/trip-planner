import { GhostFigure } from "@/features/outfits/ghost-figure";
import { OutfitFigure } from "@/features/outfits/outfit-figure";
import { figureOf } from "@/features/spaces/avatar";
import type { Person } from "@/lib/database.types";
import type { OpenableLook } from "./types";

/** Where they stand, across the picture, by how many there are. */
const PLACES = [[80], [87, 69], [90, 75, 60]];
const FOOT = "absolute bottom-3.5 h-[180px] -translate-x-1/2";

/**
 * Whoever goes, standing in the plan's picture in what they wear. The one
 * using the app stands in front, and tapping someone behind brings them
 * forward with their clothes. They are a picture otherwise: what they wear is
 * changed behind the "Outfit" button.
 */
export function PeopleIn({
  looks,
  front,
  people,
  onFront,
}: {
  looks: OpenableLook[];
  /** Whose clothes are shown below, by the id of the look. */
  front: string | null;
  people: Person[];
  onFront: (id: string) => void;
}) {
  const standing = looks.slice(0, PLACES.length);
  return standing.map(({ outfit, pieces }, index) => {
    const wearer = people.find((person) => person.id === outfit.person_id);
    const isFront = outfit.id === front;
    const name = wearer?.name ?? outfit.name;
    const figure = (
      <>
        <span className="absolute -bottom-1.5 left-1/2 h-3.5 w-24 -translate-x-1/2 bg-[radial-gradient(closest-side,rgb(30_20_40/0.4),transparent)]" />
        {pieces.length > 0 ? (
          <OutfitFigure
            pieces={pieces}
            label={`${name}’s outfit`}
            styling={outfit.styling}
            figure={wearer && figureOf(wearer.avatar)}
          />
        ) : (
          <GhostFigure className="relative h-full text-white drop-shadow-[0_1px_2px_rgb(20_20_40/0.55)]" />
        )}
      </>
    );
    const place = {
      left: `${PLACES[standing.length - 1][index]}%`,
      zIndex: isFront ? 1 : 0,
    };
    if (isFront) {
      return (
        <span key={outfit.id} className={FOOT} style={place}>
          {figure}
        </span>
      );
    }
    return (
      <button
        key={outfit.id}
        type="button"
        aria-label={`Show what ${name} wears`}
        className={`${FOOT} origin-bottom scale-[0.94] cursor-pointer transition-transform`}
        style={place}
        onClick={() => onFront(outfit.id)}
      >
        {figure}
      </button>
    );
  });
}
