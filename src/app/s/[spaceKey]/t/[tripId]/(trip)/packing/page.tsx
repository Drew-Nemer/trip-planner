import type { Metadata } from "next";
import { ActionButton } from "@/components/action-button";
import { AddButton } from "@/features/navigation/add-button";
import { TitleBar } from "@/features/navigation/title-bar";
import { getOutfitLinks } from "@/features/outfits/queries";
import { addPackingItems, addToBag } from "@/features/packing/actions";
import { AddBag, BagIcon, EditBag } from "@/features/packing/bag-sheet";
import { BagSection } from "@/features/packing/bag-tray";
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
import { BagAdd, PackingAdd } from "@/features/packing/packing-add";
import { PackingItemRow } from "@/features/packing/packing-item-row";
import { ProgressPill } from "@/features/packing/progress-pill";
import { listBags, listPackingItems } from "@/features/packing/queries";
import {
  PackingSelection,
  RepackButton,
  SelectAll,
  SelectToggle,
} from "@/features/packing/selection";
import { PackingToolbar } from "@/features/packing/toolbar";
import { PackingViewSwitch } from "@/features/packing/view-switch";
import { PetsPackingLink } from "@/features/pets/pet-links";
import { EACH_PERSON } from "@/features/spaces/by-person";
import { listPeople } from "@/features/spaces/queries";
import { getTrip } from "@/features/trips/queries";
import type { PackingCategory } from "@/lib/database.types";
import { daysBetween } from "@/lib/dates";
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

type Props = {
  params: Promise<{ spaceKey: string; tripId: string }>;
  searchParams: Promise<{
    who?: string;
    view?: string;
    by?: string;
    show?: string;
    sort?: string;
    packed?: string;
  }>;
};

/** How the address says the list is shown. */
async function readShown(searchParams: Props["searchParams"]) {
  const query = await searchParams;
  // "by=bag" and "packed=hide" are how older links said bags and left to pack.
  return {
    who: query.who ?? "all",
    view: toPackingView(
      query.view ?? (query.by === "bag" ? "bags" : undefined),
    ),
    show: toPackingShow(
      query.show ?? (query.packed === "hide" ? "left" : undefined),
    ),
    sort: toPackingSort(query.sort),
  };
}

export default async function PackingPage(props: Props) {
  const { spaceKey, tripId } = await props.params;
  const shown = await readShown(props.searchParams);
  return (
    <>
      <TitleBar
        spaceKey={spaceKey}
        tripId={tripId}
        title="Packing"
        tools={
          <PackingViewSwitch spaceKey={spaceKey} tripId={tripId} {...shown} />
        }
        add={
          <span data-tour="packing-add" className="inline-flex">
            <AddButton adds="Item" title="Add an item">
              <AddThings spaceKey={spaceKey} tripId={tripId} who={shown.who} />
            </AddButton>
          </span>
        }
      />
      <Packing {...props} />
    </>
  );
}

/** The box that adds things, for whoever the list is showing. */
async function AddThings({
  spaceKey,
  tripId,
  who,
}: {
  spaceKey: string;
  tripId: string;
  who: string;
}) {
  const [trip, items, people] = await Promise.all([
    getTrip(spaceKey, tripId),
    listPackingItems(spaceKey, tripId),
    listPeople(spaceKey),
  ]);
  return (
    <PackingAdd
      key={who}
      people={people}
      defaultPersonId={people.find((person) => person.id === who)?.id ?? null}
      days={daysBetween(trip.start_date, trip.end_date) + 1}
      listed={filterByWho(items, who).map((item) => item.name.toLowerCase())}
      onAdd={addPackingItems.bind(null, spaceKey, tripId)}
    />
  );
}

async function Packing({ params, searchParams }: Props) {
  const { spaceKey, tripId } = await params;
  const { who, view, show, sort } = await readShown(searchParams);
  const [allItems, people, outfitLinks, { saved, onTrip }] = await Promise.all([
    listPackingItems(spaceKey, tripId),
    listPeople(spaceKey),
    getOutfitLinks(spaceKey, tripId),
    listBags(spaceKey, tripId),
  ]);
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
  const packedIds = items.filter((item) => item.packed).map((item) => item.id);
  const whose =
    who === "all"
      ? "everything"
      : who === "shared"
        ? "the shared things"
        : `${person?.name ?? "these"}'s things`;

  return (
    <PackingSelection
      spaceKey={spaceKey}
      tripId={tripId}
      items={allItems.map(({ id, name, bag_id, bag, pocket, packed }) => ({
        id,
        name,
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
        {/* An empty list starts right here; later the strip's button adds. */}
        {allItems.length === 0 && (
          <AddThings spaceKey={spaceKey} tripId={tripId} who={who} />
        )}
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
            <PackingToolbar
              view={view}
              who={who}
              show={show}
              sort={sort}
              people={people.map(({ id, name }) => ({ id, name }))}
            >
              <SelectToggle />
            </PackingToolbar>

            {view === "bags" && onTrip.length === 0 && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <AddBag people={people} />
                <p className="min-w-0 flex-1 basis-56 text-sm text-muted-foreground">
                  No bags on this trip yet. Add one, then hold a thing and drag
                  it in.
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
                  const section = (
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
                  return view === "bags" ? (
                    <BagSection
                      key={block.key}
                      bagId={block.bag?.id ?? null}
                      bags={onTrip}
                    >
                      {section}
                    </BagSection>
                  ) : (
                    section
                  );
                })}
              </div>
            )}

            {view === "bags" && onTrip.length > 0 && <AddBag people={people} />}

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
