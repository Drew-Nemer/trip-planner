import { ExternalLink, Pencil, Shirt, X } from "lucide-react";
import Link from "next/link";
import { ActionButton } from "@/components/action-button";
import { ConfirmButton } from "@/components/confirm-button";
import { QuickAdd } from "@/components/quick-add";
import { Sheet } from "@/components/sheet";
import type { Activity, PackingItem, Person } from "@/lib/database.types";
import { formatShortDay } from "@/lib/dates";
import { routes } from "@/lib/routes";
import { addPieces, deleteOutfit, removePiece, updateOutfit } from "./actions";
import {
  GARMENT_SUGGESTIONS,
  hintsFor,
  SLOT_VALUES,
  SLOTS,
  type Slot,
  slotFor,
} from "./garments";
import { parseInspo } from "./inspo";
import { OutfitForm } from "./outfit-form";
import type { OutfitView } from "./queries";
import { whenLabel } from "./when";

/** One outfit, laid out head to toe, with what is and isn't packed yet. */
export function OutfitCard({
  outfit,
  people,
  activities,
  packingItems,
  days,
  spaceKey,
}: {
  outfit: OutfitView;
  people: Person[];
  activities: Activity[];
  /** The whole trip's packing list, the source of piece suggestions. */
  packingItems: PackingItem[];
  /** The trip's days, for choosing when it is worn. */
  days: string[];
  spaceKey: string;
}) {
  const owner = people.find((person) => person.id === outfit.person_id)?.name;
  const bySlot = new Map<Slot, PackingItem[]>();
  for (const piece of outfit.pieces) {
    const slot = slotFor(piece);
    bySlot.set(slot, [...(bySlot.get(slot) ?? []), piece]);
  }
  const hints = hintsFor(new Set(bySlot.keys()));
  const unpacked = outfit.pieces.filter((piece) => !piece.packed).length;
  const inspo = parseInspo(outfit.inspo);

  // Suggest the wearer's own things first, then common garments.
  const inOutfit = new Set(outfit.pieces.map((piece) => piece.id));
  const suggestions = [
    ...new Set([
      ...packingItems
        .filter(
          (item) =>
            !inOutfit.has(item.id) &&
            (item.person_id === outfit.person_id || item.person_id === null),
        )
        .map((item) => item.name),
      ...GARMENT_SUGGESTIONS,
    ]),
  ];

  return (
    <article id={`outfit-${outfit.id}`} className="card scroll-mt-4 p-4">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-2xl leading-tight">{outfit.name}</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {[
              owner,
              whenLabel(outfit),
              outfit.pieces.length === 0
                ? null
                : unpacked === 0
                  ? "All packed"
                  : `${unpacked} still to pack`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <Sheet
          title="Edit outfit"
          triggerLabel={`Edit ${outfit.name}`}
          triggerClassName="-mt-1 -mr-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-line/50"
          trigger={<Pencil className="size-5" />}
        >
          <OutfitForm
            action={updateOutfit.bind(null, spaceKey, outfit.id)}
            outfit={outfit}
            people={people}
            activities={activities}
            days={days}
            footer={
              <ConfirmButton
                action={deleteOutfit.bind(null, spaceKey, outfit.id)}
                confirmLabel="Tap again to delete"
              >
                Delete
              </ConfirmButton>
            }
          />
        </Sheet>
      </header>

      {outfit.plans.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {outfit.plans.map((plan) => (
            <li
              key={plan.id}
              className="rounded-full bg-mist px-2.5 py-1 text-xs font-medium text-pine-deep"
            >
              {formatShortDay(plan.day).split(",")[0]} · {plan.title}
            </li>
          ))}
        </ul>
      )}

      <dl className="mt-4 space-y-2.5">
        {outfit.styling && (
          <div className="grid grid-cols-[5.5rem_1fr] gap-2">
            <dt className="pt-1.5 text-xs font-medium text-muted-foreground">
              Styling
            </dt>
            <dd className="py-1 text-sm">{outfit.styling}</dd>
          </div>
        )}
        {SLOT_VALUES.filter((slot) => bySlot.has(slot)).map((slot) => (
          <div key={slot} className="grid grid-cols-[5.5rem_1fr] gap-2">
            <dt className="pt-1.5 text-xs font-medium text-muted-foreground">
              {SLOTS[slot]}
            </dt>
            <dd className="flex flex-wrap gap-1.5">
              {bySlot.get(slot)?.map((piece) => (
                <span
                  key={piece.id}
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-line bg-white py-0.5 pr-0.5 pl-2.5 text-sm"
                >
                  <span
                    role="img"
                    className={`size-2 shrink-0 rounded-full ${
                      piece.packed
                        ? "bg-pine"
                        : "border border-muted-foreground/60"
                    }`}
                    aria-label={piece.packed ? "Packed" : "Not packed yet"}
                  />
                  {piece.name}
                  <ActionButton
                    action={removePiece.bind(
                      null,
                      spaceKey,
                      outfit.id,
                      piece.id,
                    )}
                    className="grid size-7 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-line/60 disabled:opacity-50"
                  >
                    <X
                      className="size-3.5"
                      aria-label={`Take ${piece.name} out of this outfit`}
                    />
                  </ActionButton>
                </span>
              ))}
            </dd>
          </div>
        ))}
      </dl>

      {hints.length > 0 && (
        <p className="mt-3 text-xs text-muted-foreground">
          {hints.join(" · ")}
        </p>
      )}

      <div className="mt-3 flex items-center gap-2">
        <Link
          href={routes.outfit(spaceKey, outfit.trip_id, outfit.id)}
          data-tour="outfit-dress"
          className="btn btn-quiet shrink-0 px-4"
        >
          <Shirt className="size-4" /> Dress
          <span className="sr-only"> {outfit.name}</span>
        </Link>
        <div data-tour="outfit-pieces" className="min-w-0 flex-1">
          <QuickAdd
            onAdd={addPieces.bind(null, spaceKey, outfit.id)}
            label={`Add pieces to ${outfit.name}`}
            placeholder={
              outfit.pieces.length === 0
                ? "Black turtleneck, jeans, boots"
                : "Add a piece…"
            }
            suggestions={suggestions}
          />
        </div>
      </div>

      {(inspo.length > 0 || outfit.notes) && (
        <footer className="mt-3 space-y-2 border-t border-line pt-3">
          {outfit.notes && (
            <p className="whitespace-pre-line text-sm text-muted-foreground">
              {outfit.notes}
            </p>
          )}
          {inspo.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {inspo.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-paper px-3 text-sm text-pine-deep hover:bg-mist"
                  >
                    <ExternalLink className="size-4" /> {link.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </footer>
      )}
    </article>
  );
}
