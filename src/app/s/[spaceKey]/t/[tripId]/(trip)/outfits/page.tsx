import type { Metadata } from "next";
import { PersonQuickAdd } from "@/components/person-quick-add";
import { listActivities } from "@/features/itinerary/queries";
import { addOutfit } from "@/features/outfits/actions";
import { OutfitCard } from "@/features/outfits/outfit-card";
import { buildOutfitViews, getOutfitLinks } from "@/features/outfits/queries";
import { inWearingOrder } from "@/features/outfits/when";
import { listPackingItems } from "@/features/packing/queries";
import { groupByPerson } from "@/features/spaces/by-person";
import { listPeople } from "@/features/spaces/queries";
import { getTrip } from "@/features/trips/queries";
import { eachDay } from "@/lib/dates";

export const metadata: Metadata = { title: "Outfits" };

export default async function OutfitsPage({
  params,
}: {
  params: Promise<{ spaceKey: string; tripId: string }>;
}) {
  const { spaceKey, tripId } = await params;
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
  const groups = groupByPerson(outfits, people, "Anyone");
  const days = eachDay(trip.start_date, trip.end_date);

  return (
    <div className="space-y-4">
      <PersonQuickAdd
        people={people}
        unowned="Anyone"
        onAdd={addOutfit.bind(null, spaceKey, tripId, null)}
        label="Name a new outfit"
        placeholder="Saturday dinner"
      />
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
