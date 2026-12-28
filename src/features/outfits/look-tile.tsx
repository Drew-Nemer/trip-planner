import { Ellipsis, Plus } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Sheet } from "@/components/sheet";
import { figureOf } from "@/features/spaces/avatar";
import type { Activity, Person } from "@/lib/database.types";
import { formatShortDay, formatTime } from "@/lib/dates";
import { routes } from "@/lib/routes";
import { slotFor } from "./garments";
import { GhostFigure } from "./ghost-figure";
import { packingState, wornFor } from "./looks";
import { OutfitFigure } from "./outfit-figure";
import { type OutfitView, shownPieces } from "./queries";

const STAGE =
  "press flex h-60 w-full items-center justify-center rounded-2xl p-3 sm:h-72";

/**
 * One outfit as someone wearing it. Tapping the figure opens dressing; the
 * three dots open its pieces and details without leaving the page.
 */
export function LookTile({
  outfit,
  wearer,
  spaceKey,
  details,
}: {
  outfit: OutfitView;
  wearer: Person | null;
  spaceKey: string;
  /** What the three dots open. */
  details: ReactNode;
}) {
  const packing = packingState(outfit);
  const plan = wornFor(outfit);
  return (
    <article id={`outfit-${outfit.id}`} className="relative scroll-mt-4">
      <Link
        href={routes.outfit(spaceKey, outfit.trip_id, outfit.id)}
        data-tour="outfit-figure"
        aria-label={`Dress ${outfit.name}`}
        className={`${STAGE} bg-scene-ridge/70 hover:bg-scene-ridge`}
      >
        <OutfitFigure
          pieces={shownPieces(outfit).map((piece) => ({
            id: piece.id,
            name: piece.name,
            slot: slotFor(piece),
            look: piece.look,
          }))}
          label={`${outfit.name} outfit`}
          styling={outfit.styling}
          figure={wearer ? figureOf(wearer.avatar) : undefined}
        />
      </Link>
      <div className="absolute top-0.5 right-0.5" data-tour="outfit-more">
        <Sheet
          title={outfit.name}
          triggerLabel={`Pieces and details of ${outfit.name}`}
          triggerClassName="grid size-11 cursor-pointer place-items-center rounded-full text-muted-foreground hover:text-foreground"
          trigger={<Ellipsis className="size-5" />}
        >
          {details}
        </Sheet>
      </div>
      <h3 className="as-typed mt-2 line-clamp-2 leading-tight font-semibold">
        {outfit.name}
      </h3>
      <p className="mt-0.5 flex gap-1 text-sm text-muted-foreground">
        <span className="truncate">{plan ? plan.text : "No plan chosen"}</span>
        {plan && plan.more > 0 && (
          <span className="shrink-0">
            <span aria-hidden>+{plan.more}</span>
            <span className="sr-only">and {plan.more} more</span>
          </span>
        )}
      </p>
      <p className={`mt-0.5 text-sm font-semibold ${packing.tone}`}>
        {packing.text}
      </p>
    </article>
  );
}

/**
 * A plan with nothing to wear yet: a small empty figure under the looks, so
 * what is missing is easy to see and never outweighs what is chosen.
 */
export function EmptyLook({
  plan,
  who,
  children,
}: {
  plan: Activity;
  who: string | null;
  /** What tapping it opens: the outfits to choose from. */
  children: ReactNode;
}) {
  return (
    <li className="w-28 shrink-0" data-tour="outfit-undressed">
      <Sheet
        title={who ? `${who}, for ${plan.title}` : `For ${plan.title}`}
        triggerLabel={
          who
            ? `Choose what ${who} wears for ${plan.title}`
            : `Choose an outfit for ${plan.title}`
        }
        triggerClassName="press group relative flex h-32 w-full cursor-pointer items-center justify-center rounded-2xl border border-dashed border-input p-2 text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
        trigger={
          <>
            <GhostFigure className="h-full max-w-full opacity-45" />
            <span className="absolute grid size-7 place-items-center rounded-full bg-primary text-primary-foreground transition-transform group-hover:scale-110">
              <Plus className="size-4" aria-hidden />
            </span>
          </>
        }
      >
        {children}
      </Sheet>
      <p className="as-typed mt-1.5 line-clamp-2 text-[13px] leading-tight font-semibold">
        {plan.title}
      </p>
      <p className="mt-0.5 text-[13px] text-muted-foreground">
        {formatShortDay(plan.day).split(",")[0]}
        {plan.start_time && ` · ${formatTime(plan.start_time)}`}
      </p>
    </li>
  );
}
