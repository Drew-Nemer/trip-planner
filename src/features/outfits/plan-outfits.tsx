import { Plus, Shirt } from "lucide-react";
import Link from "next/link";
import { PersonQuickAdd } from "@/components/person-quick-add";
import { Sheet } from "@/components/sheet";
import { ToggleChip } from "@/components/toggle-chip";
import { groupByPerson } from "@/features/spaces/by-person";
import { PersonTag } from "@/features/spaces/person-tag";
import type { Activity, Outfit, Person } from "@/lib/database.types";
import { routes } from "@/lib/routes";
import { addOutfit, setOutfitWorn } from "./actions";

/**
 * The outfits worn for one plan: as many as it takes, for whoever is going,
 * including a couple of options for the same person. Shown as links under
 * the plan, with a picker to choose from the trip's outfits or name a new one.
 */
export function PlanOutfits({
  activity,
  outfits,
  worn,
  people,
  spaceKey,
}: {
  activity: Activity;
  /** Every outfit on the trip. */
  outfits: Outfit[];
  /** The ids of the outfits worn for this plan. */
  worn: Set<string>;
  people: Person[];
  spaceKey: string;
}) {
  const groups = groupByPerson(outfits, people, "Anyone");

  return (
    <>
      {outfits
        .filter((outfit) => worn.has(outfit.id))
        .map((outfit) => (
          <Link
            key={outfit.id}
            href={routes.outfit(spaceKey, activity.trip_id, outfit.id)}
            className="plan-link"
          >
            <Shirt className="size-4 shrink-0" />
            <span className="max-w-40 truncate">{outfit.name}</span>
            <PersonTag people={people} personId={outfit.person_id} />
          </Link>
        ))}
      <Sheet
        title={`Outfits for ${activity.title}`}
        triggerLabel={`Choose outfits for ${activity.title}`}
        triggerClassName="inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-full border border-dashed border-line px-3 text-sm text-muted-foreground hover:border-pine/40"
        trigger={
          <>
            <Plus className="size-4" /> Outfit
          </>
        }
      >
        <div className="space-y-5">
          <p className="text-sm text-muted-foreground">
            Pick as many as you like: one each, or a few options to decide
            between later.
          </p>
          {groups.map((group) => (
            <section key={group.key}>
              <h3 className="eyebrow mb-2">{group.label}</h3>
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
                    {outfit.name}
                  </ToggleChip>
                ))}
              </div>
            </section>
          ))}
          <section>
            <h3 className="eyebrow mb-2">New outfit</h3>
            <PersonQuickAdd
              people={people}
              unowned="Anyone"
              onAdd={addOutfit.bind(
                null,
                spaceKey,
                activity.trip_id,
                activity.id,
              )}
              label={`Name a new outfit for ${activity.title}`}
              placeholder="Name it, add the pieces later"
            />
          </section>
        </div>
      </Sheet>
    </>
  );
}
