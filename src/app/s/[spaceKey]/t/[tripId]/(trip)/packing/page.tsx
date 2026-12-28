import type { Metadata } from "next";
import { ActionButton } from "@/components/action-button";
import { getOutfitLinks } from "@/features/outfits/queries";
import { addPackingItems, addToBag } from "@/features/packing/actions";
import { AddBag, BagIcon, EditBag } from "@/features/packing/bag-sheet";
import { bagOwner } from "@/features/packing/bags";
import { PACKING_CATEGORIES } from "@/features/packing/categories";
import {
  filterByShow,
  filterByWho,
  inBag,
  layOutPacking,
  packingQuery,
  progress,
  toPackingShow,
  toPackingSort,
  toPackingView,
} from "@/features/packing/group";
import { forLeg, legOf, mayBeAtHome } from "@/features/packing/leg";
import { BagAdd, PackingAdd } from "@/features/packing/packing-add";
import { PackingItemRow } from "@/features/packing/packing-item-row";
import { ProgressPill } from "@/features/packing/progress-pill";
import { listBags, listPackingItems } from "@/features/packing/queries";
import {
  LegButton,
  PackingSelection,
  SelectAll,
  SelectToggle,
} from "@/features/packing/selection";
import { PackingToolbar } from "@/features/packing/toolbar";
import { PetsPackingLink } from "@/features/pets/pet-links";
import { EACH_PERSON } from "@/features/spaces/by-person";
import { listPeople } from "@/features/spaces/queries";
import { getTrip } from "@/features/trips/queries";
import type { PackingCategory } from "@/lib/database.types";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Packing" };

const STARTER_LIST =
  "Underwear, Bras, Socks, Pajamas, T-shirts, Pants, Sweater, Jacket, Shoes, Toothbrush, Toothpaste, Deodorant, Hairbrush, Skincare, Makeup, Towel, Medications, Supplements, Phone charger, Wallet, ID";

/** What an empty list says when a filter, not the trip, emptied it. */
const NOTHING_TO_SHOW = {
  all: "Nothing here yet.",
  left: "Nothing left to pack here.",
  packed: "Nothing is packed here yet.",
  loose: "Everything here is in a bag.",
} as const;

export default async function PackingPage({
  params,
  searchParams,
}: {
  params: Promise<{ spaceKey: string; tripId: string }>;
  searchParams: Promise<{
    who?: string;
    view?: string;
    by?: string;
    show?: string;
    sort?: string;
    packed?: string;
  }>;
}) {
  const { spaceKey, tripId } = await params;
  const query = await searchParams;
  const who = query.who ?? "all";
  // "by=bag" and "packed=hide" are how older links said bags and left to pack.
  const view = toPackingView(
    query.view ?? (query.by === "bag" ? "bags" : undefined),
  );
  const show = toPackingShow(
    query.show ?? (query.packed === "hide" ? "left" : undefined),
  );
  const sort = toPackingSort(query.sort);
  const [trip, listed, people, outfitLinks, { saved, onTrip }] =
    await Promise.all([
      getTrip(spaceKey, tripId),
      listPackingItems(spaceKey, tripId),
      listPeople(spaceKey),
      getOutfitLinks(spaceKey, tripId),
      listBags(spaceKey, tripId),
    ]);
  const leg = legOf(trip);
  const goingHome = leg === "home";
  const allItems = forLeg(listed, leg);
  // On the way home, what was never ticked on the way out may not be here.
  const leftBehind = new Set(
    listed.filter((item) => mayBeAtHome(item, trip)).map((item) => item.id),
  );
  const more = saved.filter((bag) => !onTrip.includes(bag));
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
  const shown = filterByShow(items, show);
  const blocks = layOutPacking(shown, view, people, { bags: onTrip, sort });
  const { packed, total } = progress(items);

  return (
    <PackingSelection
      spaceKey={spaceKey}
      tripId={tripId}
      leg={leg}
      items={allItems.map(({ id, bag_id, bag, pocket, packed }) => ({
        id,
        bag_id,
        bag,
        pocket,
        packed,
      }))}
      bags={onTrip}
      more={more}
      floating={
        total > 0 && (
          <ProgressPill
            packed={packed}
            total={total}
            goingHome={goingHome}
            narrowed={show === "left"}
            href={`${routes.packing(spaceKey, tripId)}${packingQuery({
              view,
              who,
              show: show === "left" ? "all" : "left",
              sort,
            })}`}
          />
        )
      }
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
            {goingHome && (
              <p className="-mt-2.5 mb-1 flex items-center gap-1 text-sm">
                <span className="font-semibold">Packing to go home</span>
                <LegButton
                  to="out"
                  className="min-h-11 cursor-pointer rounded-full px-2.5 text-muted-foreground underline underline-offset-4 hover:text-foreground"
                >
                  Switch back
                </LegButton>
              </p>
            )}

            <PackingToolbar
              view={view}
              who={who}
              show={show}
              sort={sort}
              people={people.map(({ id, name }) => ({ id, name }))}
            >
              <SelectToggle />
            </PackingToolbar>

            {view === "bags" && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <AddBag people={people} />
                <p className="min-w-0 flex-1 basis-56 text-sm text-muted-foreground">
                  {onTrip.length === 0
                    ? "No bags on this trip yet. Add one, then tick things into it."
                    : "A tick means it is in the bag."}
                </p>
              </div>
            )}

            {blocks.length === 0 && (
              <p className="text-sm text-muted-foreground">
                {NOTHING_TO_SHOW[show]}
              </p>
            )}

            {/* By bag, each bag is its own surface: a bag is a thing you pick
                up. Otherwise the whole list is one surface with headings. */}
            {blocks.length > 0 && (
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
                      : null;
                  const owner = block.bag && bagOwner(block.bag, people);
                  // A bag counts everything in it, whatever the list is
                  // narrowed to, so a filter never makes a full bag say Empty.
                  const count = block.bag
                    ? inBag(allItems, block.bag.id)
                    : { total: block.total, left: block.left };
                  return (
                    <section
                      key={block.key}
                      aria-label={block.label}
                      className={`px-1 pt-3 pb-1 ${view === "bags" ? "card" : ""}`}
                    >
                      <div className="flex items-center gap-2 px-3 pb-1 text-sm">
                        <h2 className="flex min-w-0 items-center gap-2 font-semibold">
                          {Icon && <Icon className="size-[18px]" aria-hidden />}
                          {block.bag && <BagIcon bag={block.bag} />}
                          <span
                            className={`min-w-0 truncate ${block.bag ? "as-typed" : ""}`}
                          >
                            {block.label}
                          </span>
                        </h2>
                        {owner && (
                          <span className="shrink-0 text-muted-foreground">
                            {owner}
                          </span>
                        )}
                        <SelectAll
                          ids={block.sections.flatMap((section) =>
                            section.items.map((item) => item.id),
                          )}
                        />
                        <span
                          className={`ml-auto shrink-0 ${count.total > 0 && count.left === 0 ? "text-brand" : "text-muted-foreground"}`}
                        >
                          {block.bag
                            ? count.total === 0
                              ? "Empty"
                              : `${count.total - count.left} of ${count.total} in`
                            : count.left === 0
                              ? "Done"
                              : `${count.left} to go`}
                        </span>
                        {block.bag && (
                          <EditBag bag={block.bag} people={people} />
                        )}
                      </div>
                      {block.sections.map((section) => (
                        <div key={section.key}>
                          {section.label && (
                            <h3 className="eyebrow mt-2 border-t border-border px-3 pt-2.5">
                              {section.label}
                            </h3>
                          )}
                          <ul>
                            {section.items.map((item) => (
                              <PackingItemRow
                                key={item.id}
                                item={item}
                                leg={leg}
                                note={
                                  leftBehind.has(item.id) && !item.packed
                                    ? "Not ticked on the way there"
                                    : undefined
                                }
                                people={people}
                                bags={onTrip}
                                more={more}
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
                      ))}
                      {block.bag && (
                        <div
                          className={`px-2 pt-2 pb-1.5 ${block.total > 0 ? "mt-1 border-t border-border" : ""}`}
                        >
                          <BagAdd
                            bag={block.label}
                            onAdd={addToBag.bind(
                              null,
                              spaceKey,
                              tripId,
                              person?.id ?? block.bag.person_id,
                              block.bag.id,
                            )}
                          />
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            )}

            {!goingHome && allItems.some((item) => item.packed) && (
              <div className="flex flex-col items-start gap-1 pt-2">
                <LegButton to="home" className="btn btn-quiet">
                  Repack for the way home
                </LegButton>
                <p className="text-xs text-muted-foreground">
                  The same list with fresh ticks, for everyone. What you ticked
                  for the way there stays saved.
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
