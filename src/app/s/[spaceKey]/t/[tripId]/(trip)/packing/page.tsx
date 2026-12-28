import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/action-button";
import { ConfirmButton } from "@/components/confirm-button";
import { PersonQuickAdd } from "@/components/person-quick-add";
import { getOutfitLinks } from "@/features/outfits/queries";
import { addPackingItems, unpackAll } from "@/features/packing/actions";
import { PACKING_CATEGORIES } from "@/features/packing/categories";
import {
  filterByWho,
  type GroupBy,
  groupItems,
  progress,
} from "@/features/packing/group";
import { PackingItemRow } from "@/features/packing/packing-item-row";
import { listPackingItems } from "@/features/packing/queries";
import { EACH_PERSON } from "@/features/spaces/by-person";
import { listPeople } from "@/features/spaces/queries";
import type { PackingCategory } from "@/lib/database.types";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Packing" };

const STARTER_LIST =
  "Underwear, Bras, Socks, Pajamas, T-shirts, Pants, Sweater, Jacket, Shoes, Toothbrush, Toothpaste, Deodorant, Hairbrush, Skincare, Makeup, Towel, Medications, Supplements, Phone charger, Wallet, ID";

export default async function PackingPage({
  params,
  searchParams,
}: {
  params: Promise<{ spaceKey: string; tripId: string }>;
  searchParams: Promise<{ who?: string; by?: string }>;
}) {
  const { spaceKey, tripId } = await params;
  const { who = "all", by: byParam } = await searchParams;
  const by: GroupBy = byParam === "bag" ? "bag" : "category";
  const [allItems, people, outfitLinks] = await Promise.all([
    listPackingItems(spaceKey, tripId),
    listPeople(spaceKey),
    getOutfitLinks(spaceKey, tripId),
  ]);
  const person = people.find((p) => p.id === who) ?? null;
  const outfitsWith = (itemId: string) =>
    outfitLinks.items
      .filter((link) => link.packing_item_id === itemId)
      .flatMap(
        (link) =>
          outfitLinks.outfits.find((outfit) => outfit.id === link.outfit_id)
            ?.name ?? [],
      );
  // On the everyone view the basics are personal: a wallet and an ID each.
  const starterFor =
    person?.id ?? (who === "all" && people.length > 1 ? EACH_PERSON : null);

  const items = filterByWho(allItems, who);
  const groups = groupItems(items, by);
  const { packed, total, done } = progress(items);
  const bags = [...new Set(allItems.flatMap((item) => item.bag ?? []))].sort();

  const href = (next: { who?: string; by?: GroupBy }) => {
    const query = new URLSearchParams();
    const nextWho = next.who ?? who;
    const nextBy = next.by ?? by;
    if (nextWho !== "all") query.set("who", nextWho);
    if (nextBy !== "category") query.set("by", nextBy);
    const suffix = query.size > 0 ? `?${query}` : "";
    return routes.packing(spaceKey, tripId) + suffix;
  };

  const whoChips = [
    { value: "all", label: "Everyone" },
    ...people.map((p) => ({ value: p.id, label: p.name })),
    { value: "shared", label: "Shared" },
  ];

  return (
    <div className="space-y-6">
      <PersonQuickAdd
        key={who}
        people={people}
        defaultPersonId={person?.id ?? null}
        offerEach
        onAdd={addPackingItems.bind(null, spaceKey, tripId)}
        label="Add things to pack"
        placeholder="3 socks, charger, toothbrush"
      />

      {allItems.length === 0 ? (
        <div className="card space-y-3 p-6">
          <p className="text-muted-foreground">
            Type whatever comes to mind above, several at once if you like. Each
            thing is filed into a category for you.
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
          {people.length > 0 && (
            <nav aria-label="Whose things" className="flex flex-wrap gap-2">
              {whoChips.map((chip) => (
                <Link
                  key={chip.value}
                  href={href({ who: chip.value })}
                  replace
                  scroll={false}
                  aria-current={who === chip.value ? "true" : undefined}
                  className={`chip ${who === chip.value ? "chip-on" : ""}`}
                >
                  {chip.label}
                </Link>
              ))}
            </nav>
          )}

          <div>
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
              <p className="font-medium">
                {done
                  ? "All packed"
                  : total === 0
                    ? "Nothing here yet"
                    : `${packed} of ${total} packed`}
              </p>
              <Link
                href={href({ by: by === "bag" ? "category" : "bag" })}
                replace
                scroll={false}
                className="text-pine-deep underline-offset-4 hover:underline"
              >
                {by === "bag" ? "Group by category" : "Group by bag"}
              </Link>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-line">
              <div
                className="h-full rounded-full bg-pine transition-[width]"
                style={{ width: `${total ? (packed / total) * 100 : 0}%` }}
              />
            </div>
          </div>

          {groups.map((group) => {
            const Icon =
              by === "category"
                ? PACKING_CATEGORIES[group.key as PackingCategory].icon
                : null;
            const left = group.items.filter((item) => !item.packed).length;
            return (
              <section key={group.key} className="card px-1 pt-3 pb-1">
                <h2 className="flex items-center gap-2 px-3 pb-1 text-sm font-semibold">
                  {Icon && <Icon className="size-4 text-pine" />}
                  {group.label}
                  <span className="ml-auto font-normal text-muted-foreground">
                    {left === 0 ? "Done" : `${left} to go`}
                  </span>
                </h2>
                <ul>
                  {group.items.map((item) => (
                    <PackingItemRow
                      key={item.id}
                      item={item}
                      people={people}
                      bags={bags}
                      outfits={outfitsWith(item.id)}
                      spaceKey={spaceKey}
                      showOwner={who === "all" && people.length > 0}
                    />
                  ))}
                </ul>
              </section>
            );
          })}

          {allItems.some((item) => item.packed) && (
            <div className="flex flex-col items-start gap-1 pt-2">
              <ConfirmButton
                action={unpackAll.bind(null, spaceKey, tripId)}
                confirmLabel="Tap again to uncheck everything"
                className="btn btn-quiet"
              >
                Repack for the way home
              </ConfirmButton>
              <p className="text-xs text-muted-foreground">
                Unchecks the whole list so you can pack it again.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
