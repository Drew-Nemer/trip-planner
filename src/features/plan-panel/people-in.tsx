import { GhostFigure } from "@/features/outfits/ghost-figure";
import { OutfitFigure } from "@/features/outfits/outfit-figure";
import { ToLook } from "@/features/outfits/to-look";
import { figureOf } from "@/features/spaces/avatar";
import type { Activity, Person } from "@/lib/database.types";
import type { OpenableLook } from "./types";

/** Where they stand, across the picture, by how many there are. */
const PLACES = [[80], [87, 69], [90, 75, 60]];
const FOOT = "absolute bottom-3.5 h-[180px] -translate-x-1/2";

/**
 * Whoever goes, standing in the plan's picture in what they wear. The one
 * using the app stands in front. Tapping someone behind brings them forward
 * with their clothes, and tapping the one in front changes the look.
 */
export function PeopleIn({
  plan,
  looks,
  front,
  people,
  onFront,
  over,
}: {
  plan: Activity;
  looks: OpenableLook[];
  /** Whose clothes are shown below, by the id of the look. */
  front: string | null;
  people: Person[];
  onFront: (id: string) => void;
  /** Once the plan is over, what was worn was worn. */
  over: boolean;
}) {
  if (looks.length === 0) {
    return over ? null : (
      <span className={FOOT} style={{ left: "80%" }}>
        <ToLook
          plan={plan}
          worn={[]}
          replace
          label="Choose what to wear"
          className="block h-full cursor-pointer text-white drop-shadow-[0_1px_2px_rgb(20_20_40/0.55)]"
        >
          <GhostFigure className="h-full" />
        </ToLook>
      </span>
    );
  }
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
            label={`${name}’s look`}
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
          {over ? (
            figure
          ) : (
            <ToLook
              plan={plan}
              worn={[outfit.id]}
              replace
              label={`Change ${name}’s look`}
              className="block h-full cursor-pointer"
            >
              {figure}
            </ToLook>
          )}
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
