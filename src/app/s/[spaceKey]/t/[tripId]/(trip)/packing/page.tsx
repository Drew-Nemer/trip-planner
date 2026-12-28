import { Briefcase, Eye, EyeOff, List, Users } from "lucide-react";
import type { Metadata } from "next";
import { ActionButton } from "@/components/action-button";
import { FilterChips } from "@/components/filter-chips";
import { LayerChip } from "@/components/layer-chip";
import { SegmentedLinks } from "@/components/segmented-links";
import { getOutfitLinks } from "@/features/outfits/queries";
import { addPackingItems, addToBag } from "@/features/packing/actions";
import { PACKING_CATEGORIES } from "@/features/packing/categories";
import {
  bagNames,
  filterByWho,
  layOutPacking,
  type PackingView,
  pocketNames,
  progress,
  toPackingView,
} from "@/features/packing/group";
import { BagAdd, PackingAdd } from "@/features/packing/packing-add";
import { PackingItemRow } from "@/features/packing/packing-item-row";
import { listPackingItems } from "@/features/packing/queries";
import {
  PackingSelection,
  RepackButton,
  SelectAll,
  SelectToggle,
} from "@/features/packing/selection";
import { PetsPackingLink } from "@/features/pets/pet-links";
import { EACH_PERSON } from "@/features/spaces/by-person";
import { listPeople } from "@/features/spaces/queries";
import type { PackingCategory } from "@/lib/database.types";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Packing" };

const STARTER_LIST =
  "Underwear, Bras, Socks, Pajamas, T-shirts, Pants, Sweater, Jacket, Shoes, Toothbrush, Toothpaste, Deodorant, Hairbrush, Skincare, Makeup, Towel, Medications, Supplements, Phone charger, Wallet, ID";

const VIEWS = [
  { value: "list", label: "List", icon: List },
  { value: "bags", label: "Bags", icon: Briefcase },
  { value: "people", label: "People", icon: Users },
] as const;

export default async function PackingPage({
  params,
  searchParams,
}: {
  params: Promise<{ spaceKey: string; tripId: string }>;
  searchParams: Promise<{
    who?: string;
    view?: string;
    by?: string;
    packed?: string;
  }>;
}) {
  const { spaceKey, tripId } = await params;
  const {
    who = "all",
    view: viewParam,
    by,
    packed: packedParam,
  } = await searchParams;
  // A layer that can be switched off: with a lot ticked, only what is left shows.
  const hidePacked = packedParam === "hide";
  // "by=bag" is how the bags view was addressed before it had a switch.
  const view = toPackingView(viewParam ?? (by === "bag" ? "bags" : undefined));
  const [allItems, people, outfitLinks] = await Promise.all([
    listPackingItems(spaceKey, tripId),
    listPeople(spaceKey),
    getOutfitLinks(spaceKey, tripId),
  ]);
  const person = people.find((p) => p.id === who) ?? null;
  const outfitsWith = (itemId: string) =>
    outfitLinks.items
      .filter((link) => link.packing_item_id === itemId)
      .flatMap((link) => {
        const outfit = outfitLinks.outfits.find((o) => o.id === link.outfit_id);
        return outfit ? { id: outfit.id, name: outfit.name } : [];
      });
  // On the everyone view the basics are personal: a wallet and an ID each.
  const starterFor =
    person?.id ?? (who === "all" && people.length > 1 ? EACH_PERSON : null);

  const items = filterByWho(allItems, who);
  const blocks = layOutPacking(items, view, people);
  const { packed, total, done } = progress(items);
  const bags = bagNames(allItems);
  const pockets = pocketNames(allItems);
  const allPockets = [...new Set(Object.values(pockets).flat())].sort();
  const packedIds = items.filter((item) => item.packed).map((item) => item.id);
  const whose =
    who === "all"
      ? "everything"
      : who === "shared"
        ? "the shared things"
        : `${person?.name ?? "these"}'s things`;

  const href = (next: {
    who?: string;
    view?: PackingView;
    hidePacked?: boolean;
  }) => {
    const query = new URLSearchParams();
    const nextWho = next.who ?? who;
    const nextView = next.view ?? view;
    if (nextView !== "list") query.set("view", nextView);
    if (nextWho !== "all") query.set("who", nextWho);
    if (next.hidePacked ?? hidePacked) query.set("packed", "hide");
    const suffix = query.size > 0 ? `?${query}` : "";
    return routes.packing(spaceKey, tripId) + suffix;
  };

  return (
    <PackingSelection
      spaceKey={spaceKey}
      items={allItems.map(({ id, bag, pocket, packed }) => ({
        id,
        bag,
        pocket,
        packed,
      }))}
      bags={bags}
      pockets={pockets}
    >
      <div className="space-y-5">
        <div data-tour="packing-add">
          <PackingAdd
            key={who}
            people={people}
            defaultPersonId={person?.id ?? null}
            listed={items.map((item) => item.name.toLowerCase())}
            onAdd={addPackingItems.bind(null, spaceKey, tripId)}
          />
        </div>

        {allItems.length === 0 ? (
          <div className="card space-y-3 p-6">
            <p className="text-muted-foreground">
              Type whatever comes to mind above, several at once if you like.
              Each thing is filed into a category for you.
            </p>
            <ActionButton
              action={addPackingItems.bind(
                null,
                spaceKey,
                tripId,
                starterFor,
                STARTER_LIST,
              )}
            >
              {starterFor === EACH_PERSON
                ? "Or start each of you with the basics"
                : "Or start from the basics"}
            </ActionButton>
          </div>
        ) : (
          <>
            <div>
              <p className="mb-1.5 text-sm font-medium">
                {done
                  ? "All packed"
                  : total === 0
                    ? "Nothing here yet"
                    : `${packed} of ${total} packed`}
              </p>
              <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full rounded-full bg-brand transition-[width]"
                  style={{ width: `${total ? (packed / total) * 100 : 0}%` }}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div data-tour="packing-views">
                <SegmentedLinks
                  label="Packing view"
                  current={view}
                  options={VIEWS.map((option) => ({
                    ...option,
                    href: href({ view: option.value }),
                  }))}
                />
              </div>
              <SelectToggle />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {people.length > 0 && view !== "people" && (
                <FilterChips
                  label="Whose things"
                  current={who}
                  options={[
                    { value: "all", label: "Everyone" },
                    ...people.map((p) => ({ value: p.id, label: p.name })),
                    { value: "shared", label: "Shared" },
                  ].map((chip) => ({
                    ...chip,
                    href: href({ who: chip.value }),
                  }))}
                />
              )}
              {packed > 0 && (
                <span data-tour="packing-hide-packed" className="inline-flex">
                  <LayerChip
                    on={hidePacked}
                    href={href({ hidePacked: !hidePacked })}
                  >
                    {hidePacked ? (
                      <EyeOff className="size-4" aria-hidden />
                    ) : (
                      <Eye className="size-4" aria-hidden />
                    )}
                    {hidePacked ? "Packed hidden" : "Hide packed"}
                  </LayerChip>
                </span>
              )}
            </div>

            {view === "bags" && bags.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Nothing is in a bag yet. Tap Select, pick a few things, then
                Move to… and name the bag.
              </p>
            )}

            {/* By bag, each bag is its own surface: a bag is a thing you pick
                up. Otherwise the whole list is one surface with headings. */}
            <div
              className={
                view === "bags"
                  ? "space-y-4"
                  : "card divide-y divide-border overflow-hidden"
              }
            >
              {blocks.map((block) => {
                const Icon =
                  view === "list"
                    ? PACKING_CATEGORIES[block.key as PackingCategory].icon
                    : view === "bags" && block.bag
                      ? Briefcase
                      : null;
                return (
                  <section
                    key={block.key}
                    aria-label={block.label}
                    className={`px-1 pt-3 pb-1 ${view === "bags" ? "card" : ""}`}
                  >
                    <h2 className="flex items-center gap-2 px-3 pb-1 text-sm font-semibold">
                      {Icon && <Icon className="size-[18px]" aria-hidden />}
                      {block.label}
                      <SelectAll
                        ids={block.sections.flatMap((section) =>
                          section.items.map((item) => item.id),
                        )}
                      />
                      <span
                        className={`ml-auto font-normal ${block.left === 0 ? "text-brand" : "text-muted-foreground"}`}
                      >
                        {block.left === 0 ? "Done" : `${block.left} to go`}
                      </span>
                    </h2>
                    {block.sections.map((section) => {
                      const rows = hidePacked
                        ? section.items.filter((item) => !item.packed)
                        : section.items;
                      if (rows.length === 0) return null;
                      return (
                        <div key={section.key}>
                          {section.label && (
                            <h3 className="eyebrow mt-2 border-t border-border px-3 pt-2.5">
                              {section.label}
                            </h3>
                          )}
                          <ul>
                            {rows.map((item) => (
                              <PackingItemRow
                                key={item.id}
                                item={item}
                                people={people}
                                bags={bags}
                                pockets={allPockets}
                                outfits={outfitsWith(item.id)}
                                spaceKey={spaceKey}
                                showOwner={
                                  view !== "people" &&
                                  who === "all" &&
                                  people.length > 0
                                }
                                showPlace={view !== "bags"}
                              />
                            ))}
                          </ul>
                        </div>
                      );
                    })}
                    {hidePacked && block.total > block.left && (
                      <p className="px-3 pb-2 text-xs text-muted-foreground">
                        {block.total - block.left} packed
                      </p>
                    )}
                    {view === "bags" && block.bag && (
                      <div className="mt-1 border-t border-border px-2 pt-2 pb-1.5">
                        <BagAdd
                          bag={block.label}
                          onAdd={addToBag.bind(
                            null,
                            spaceKey,
                            tripId,
                            person?.id ?? null,
                            block.bag,
                          )}
                        />
                      </div>
                    )}
                  </section>
                );
              })}
            </div>

            {packedIds.length > 0 && (
              <div className="flex flex-col items-start gap-1 pt-2">
                <RepackButton ids={packedIds}>
                  Repack for the way home
                </RepackButton>
                <p className="text-xs text-muted-foreground">
                  Unticks {whose} here ({packedIds.length} packed) so you can
                  pack again. You can undo it.
                </p>
              </div>
            )}
          </>
        )}
        <PetsPackingLink spaceKey={spaceKey} tripId={tripId} />
      </div>
    </PackingSelection>
  );
}
