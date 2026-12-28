import { ExternalLink, Shirt, X } from "lucide-react";
import Link from "next/link";
import { ActionButton } from "@/components/action-button";
import { ConfirmButton } from "@/components/confirm-button";
import { QuickAdd } from "@/components/quick-add";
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
import { packingState } from "./looks";
import { OutfitForm } from "./outfit-form";
import type { OutfitView } from "./queries";
import { whenLabel } from "./when";

/**
 * Everything about one outfit that its tile leaves out, for the panel that
 * opens from the tile: its plans, its pieces head to toe with what is and
 * isn't packed, notes and links, and last the form that changes it.
 */
export function LookDetails({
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
  const bySlot = new Map<Slot, PackingItem[]>();
  for (const piece of outfit.pieces) {
    const slot = slotFor(piece);
    bySlot.set(slot, [...(bySlot.get(slot) ?? []), piece]);
  }
  const hints = hintsFor(new Set(bySlot.keys()));
  const packing = packingState(outfit);
  const wearer = people.find((person) => person.id === outfit.person_id);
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
    <div className="space-y-5">
      <div className="-mt-2 space-y-2">
        <p className="text-sm text-muted-foreground">
          {[wearer?.name, whenLabel(outfit)].filter(Boolean).join(" · ")}
          {(wearer || whenLabel(outfit)) && " · "}
          <span className={`font-semibold ${packing.tone}`}>
            {packing.text}
          </span>
        </p>
        {outfit.plans.length > 0 && (
          <ul className="space-y-0.5 text-sm">
            {outfit.plans.map((plan) => (
              <li key={plan.id}>
                <span className="text-muted-foreground">
                  {formatShortDay(plan.day).split(",")[0]} ·{" "}
                </span>
                {plan.title}
              </li>
            ))}
          </ul>
        )}
        <Link
          href={routes.outfit(spaceKey, outfit.trip_id, outfit.id)}
          className="plan-link"
        >
          <Shirt className="size-4 shrink-0" aria-hidden />
          Dress the figure
        </Link>
      </div>

      <section>
        <h3 className="eyebrow mb-2">Pieces</h3>
        <dl className="space-y-2.5">
          {outfit.styling && (
            <div className="gap-2 sm:grid sm:grid-cols-[5.5rem_1fr]">
              <dt className="pb-1 text-xs font-medium text-muted-foreground sm:pt-1.5 sm:pb-0">
                Styling
              </dt>
              <dd className="py-1 text-sm">{outfit.styling}</dd>
            </div>
          )}
          {SLOT_VALUES.filter((slot) => bySlot.has(slot)).map((slot) => (
            <div key={slot} className="gap-2 sm:grid sm:grid-cols-[5.5rem_1fr]">
              <dt className="pb-1 text-xs font-medium text-muted-foreground sm:pt-1.5 sm:pb-0">
                {SLOTS[slot]}
              </dt>
              <dd className="flex flex-wrap gap-1.5">
                {bySlot.get(slot)?.map((piece) => (
                  <span
                    key={piece.id}
                    className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-line bg-card py-0.5 pr-0.5 pl-2.5 text-sm"
                  >
                    <span
                      role="img"
                      className={`size-2 shrink-0 rounded-full ${
                        piece.packed
                          ? "bg-success"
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
                      className="-my-1 grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-line/60 disabled:opacity-50"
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

        <div data-tour="outfit-pieces" className="mt-3">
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
      </section>

      {(inspo.length > 0 || outfit.notes) && (
        <section className="space-y-2">
          <h3 className="eyebrow">Notes and inspiration</h3>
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
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-muted px-3 text-sm hover:bg-accent"
                  >
                    <ExternalLink className="size-4" /> {link.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <details className="group border-t border-line pt-1">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-semibold [&::-webkit-details-marker]:hidden">
          Change its name, plans or notes
          <span
            aria-hidden
            className="text-muted-foreground transition-transform group-open:rotate-45"
          >
            +
          </span>
        </summary>
        <div className="pt-2">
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
        </div>
      </details>
    </div>
  );
}
