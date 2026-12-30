import "server-only";
import { Hanger } from "@/components/icons";
import { frost } from "@/components/kit/day";
import { Sheet } from "@/components/sheet";
import { figureOf } from "@/features/spaces/avatar";
import type { Person } from "@/lib/database.types";
import { slotFor } from "../garments";
import { OutfitFigure } from "../outfit-figure";
import { placeInDay } from "../place";
import { type OutfitView, shownPieces } from "../queries";
import { WearThis } from "./wear-this";

/**
 * On the stage of a look that was started for a plan: her other looks, to
 * wear one of those for it instead of putting a new one together.
 */
export function OneYouHave({
  spaceKey,
  outfit,
  others,
  people,
}: {
  spaceKey: string;
  /** The look on the stage, with nothing on yet. */
  outfit: OutfitView;
  /** Every look of the trip. */
  others: OutfitView[];
  people: Person[];
}) {
  const ready = others.filter(
    ({ id, person_id, pieces }) =>
      id !== outfit.id && person_id === outfit.person_id && pieces.length > 0,
  );
  if (outfit.plans.length === 0 || ready.length === 0) return null;
  const wearer = people.find(({ id }) => id === outfit.person_id);
  const plans = outfit.plans.map(({ id }) => id);
  return (
    <Sheet
      title={`For ${outfit.plans.map(({ title }) => title).join(" and ")}`}
      triggerClassName={`press ${frost("button")} flex w-18 cursor-pointer flex-col items-center gap-1 rounded-2xl px-1 pt-2.5 pb-2 text-xs leading-tight font-bold`}
      trigger={
        <>
          <Hanger className="size-6" aria-hidden /> One you have
        </>
      }
    >
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {ready.map((look) => (
          <li key={look.id}>
            <WearThis
              spaceKey={spaceKey}
              tripId={outfit.trip_id}
              instead={{
                ...ownPlace(outfit),
                startedId: outfit.id,
                outfitId: look.id,
                on: plans.filter(
                  (plan) => !look.plans.some(({ id }) => id === plan),
                ),
                off: plans,
              }}
              name={look.name}
              plan={outfit.plans[0].title}
            >
              <span className="block h-36">
                <OutfitFigure
                  pieces={shownPieces(look).map((piece) => ({
                    id: piece.id,
                    name: piece.name,
                    slot: slotFor(piece),
                    look: piece.look,
                  }))}
                  label=""
                  styling={look.styling}
                  figure={wearer && figureOf(wearer.avatar)}
                />
              </span>
              <span className="as-typed line-clamp-2 text-sm leading-tight font-semibold break-words">
                {look.name}
              </span>
            </WearThis>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

/** Where the look is in its days without its plans, and where it was put. */
function ownPlace(outfit: OutfitView) {
  const [plan] = outfit.plans;
  return {
    stays: { day: plan.day, place: placeInDay(outfit, plan) },
    was: { day: outfit.day, place: outfit.day ? placeInDay(outfit) : null },
  };
}
