import type { Metadata } from "next";
import { FilterChips } from "@/components/filter-chips";
import { PersonQuickAdd } from "@/components/person-quick-add";
import { listActivities } from "@/features/itinerary/queries";
import { TitleBar } from "@/features/navigation/title-bar";
import { addOutfit } from "@/features/outfits/actions";
import { OutfitCard } from "@/features/outfits/outfit-card";
import { buildOutfitViews, getOutfitLinks } from "@/features/outfits/queries";
import { inWearingOrder } from "@/features/outfits/when";
import { listPackingItems } from "@/features/packing/queries";
import { groupByPerson } from "@/features/spaces/by-person";
import { listPeople } from "@/features/spaces/queries";
import { getTrip } from "@/features/trips/queries";
import { eachDay } from "@/lib/dates";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Outfits" };

type Props = {
  params: Promise<{ spaceKey: string; tripId: string }>;
  searchParams: Promise<{ who?: string }>;
};

export default async function OutfitsPage(props: Props) {
  const { spaceKey, tripId } = await props.params;
  return (
    <>
      <TitleBar spaceKey={spaceKey} tripId={tripId} title="Outfits" />
      <Outfits {...props} />
    </>
  );
}

async function Outfits({ params, searchParams }: Props) {
  const { spaceKey, tripId } = await params;
  const { who = "all" } = await searchParams;
  const [trip, links, packingItems, activities, people] = await Promise.all([
    getTrip(spaceKey, tripId),
    getOutfitLinks(spaceKey, tripId),
    listPackingItems(spaceKey, tripId),
    listActivities(spaceKey, tripId),
    listPeople(spaceKey),
  ]);
  const outfits = inWearingOrder(
    buildOutfitViews(links, packingItems, activities),
  );
  // The same "whose" filter as the packing list, under the same name.
  const person = people.find((p) => p.id === who) ?? null;
  const shown =
    who === "shared"
      ? outfits.filter((outfit) => !outfit.person_id)
      : person
        ? outfits.filter((outfit) => outfit.person_id === person.id)
        : outfits;
  const groups = groupByPerson(shown, people, "Anyone");
  const base = routes.outfits(spaceKey, tripId);
  const days = eachDay(trip.start_date, trip.end_date);

  return (
    <div className="space-y-4">
      <div data-tour="outfits-add">
        <PersonQuickAdd
          key={who}
          people={people}
          defaultPersonId={person?.id ?? null}
          unowned="Anyone"
          onAdd={addOutfit.bind(null, spaceKey, tripId, null)}
          label="Name a new outfit"
          placeholder="Saturday dinner"
        />
      </div>
      {people.length > 1 && outfits.length > 0 && (
        <FilterChips
          label="Whose outfits"
          current={person ? person.id : who === "shared" ? "shared" : "all"}
          options={[
            { value: "all", label: "Everyone", href: base },
            ...people.map((p) => ({
              value: p.id,
              label: p.name,
              href: `${base}?who=${p.id}`,
            })),
            ...(outfits.some((outfit) => !outfit.person_id)
              ? [
                  {
                    value: "shared",
                    label: "Anyone",
                    href: `${base}?who=shared`,
                  },
                ]
              : []),
          ]}
        />
      )}
      {outfits.length > 0 && shown.length === 0 && (
        <p className="text-muted-foreground">No outfits here yet.</p>
      )}
      {outfits.length === 0 && (
        <p className="card p-6 text-muted-foreground">
          Name an outfit, then type its pieces. Anything new is added to the
          packing list for you, and each piece shows whether it’s packed.
        </p>
      )}
      {groups.map((group) => (
        <section key={group.key} className="space-y-4">
          {groups.length > 1 && <h2 className="eyebrow pt-2">{group.label}</h2>}
          {group.items.map((outfit) => (
            <OutfitCard
              key={outfit.id}
              outfit={outfit}
              people={people}
              activities={activities}
              packingItems={packingItems}
              days={days}
              spaceKey={spaceKey}
            />
          ))}
        </section>
      ))}
    </div>
  );
}
