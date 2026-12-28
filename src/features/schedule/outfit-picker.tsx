import { Shirt } from "lucide-react";
import Link from "next/link";
import { PersonQuickAdd } from "@/components/person-quick-add";
import { ToggleChip } from "@/components/toggle-chip";
import { addOutfit, setOutfitWorn } from "@/features/outfits/actions";
import { groupByPerson } from "@/features/spaces/by-person";
import type { Activity, Outfit, Person } from "@/lib/database.types";
import { routes } from "@/lib/routes";

/**
 * Chooses what is worn for one plan: tap any of the trip's outfits on or
 * off, or name a new one on the spot. Opened for one person, it offers that
 * person's outfits and the ones that belong to nobody in particular.
 */
export function OutfitPicker({
  activity,
  outfits,
  worn,
  people,
  wearer,
  spaceKey,
}: {
  activity: Activity;
  /** Every outfit on the trip. */
  outfits: Outfit[];
  /** The ids of the outfits worn for this plan. */
  worn: Set<string>;
  people: Person[];
  /** Whose outfit is being chosen. Left out, everyone's are offered. */
  wearer?: Person | null;
  spaceKey: string;
}) {
  const offered = wearer
    ? outfits.filter(
        (outfit) => outfit.person_id === wearer.id || outfit.person_id === null,
      )
    : outfits;
  const groups = groupByPerson(offered, people, "Anyone");
  const wearing = offered.filter((outfit) => worn.has(outfit.id));

  return (
    <div className="space-y-4">
      {groups.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {wearer ? `${wearer.name} has no outfits yet.` : "No outfits yet."}{" "}
          Name one below and it is set for this plan.
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">
          Tap one or more. A few options to decide between later is fine.
        </p>
      )}
      {groups.map((group) => (
        <section key={group.key}>
          {groups.length > 1 && <h4 className="eyebrow mb-2">{group.label}</h4>}
          <div className="flex flex-wrap gap-2">
            {group.items.map((outfit) => (
              <ToggleChip
                key={outfit.id}
                on={worn.has(outfit.id)}
                onChange={setOutfitWorn.bind(
                  null,
                  spaceKey,
                  outfit.id,
                  activity.id,
                )}
              >
                <span className="as-typed">{outfit.name}</span>
              </ToggleChip>
            ))}
          </div>
        </section>
      ))}
      {wearing.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {wearing.map((outfit) => (
            <li key={outfit.id}>
              <Link
                href={routes.outfit(spaceKey, activity.trip_id, outfit.id)}
                className="plan-link"
              >
                <Shirt className="size-4 shrink-0" aria-hidden />
                <span>
                  Dress <span className="as-typed">{outfit.name}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <PersonQuickAdd
        people={people}
        defaultPersonId={wearer?.id ?? null}
        unowned="Anyone"
        onAdd={addOutfit.bind(null, spaceKey, activity.trip_id, activity.id)}
        label={`Name a new outfit for ${activity.title}`}
        placeholder="Name a new outfit"
      />
    </div>
  );
}
