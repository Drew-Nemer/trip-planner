import type { Metadata } from "next";
import { PersonQuickAdd } from "@/components/person-quick-add";
import { listActivities } from "@/features/itinerary/queries";
import { addOutfit } from "@/features/outfits/actions";
import { OutfitCard } from "@/features/outfits/outfit-card";
import { buildOutfitViews, getOutfitLinks } from "@/features/outfits/queries";
import { listPackingItems } from "@/features/packing/queries";
import { listPeople } from "@/features/spaces/queries";

export const metadata: Metadata = { title: "Outfits" };

export default async function OutfitsPage({
  params,
}: {
  params: Promise<{ spaceKey: string; tripId: string }>;
}) {
  const { spaceKey, tripId } = await params;
  const [links, packingItems, activities, people] = await Promise.all([
    getOutfitLinks(spaceKey, tripId),
    listPackingItems(spaceKey, tripId),
    listActivities(spaceKey, tripId),
    listPeople(spaceKey),
  ]);
  const outfits = buildOutfitViews(links, packingItems, activities);

  return (
    <div className="space-y-4">
      <PersonQuickAdd
        people={people}
        onAdd={addOutfit.bind(null, spaceKey, tripId)}
        label="Name a new outfit"
        placeholder="Saturday dinner"
      />
      {outfits.length === 0 && (
        <p className="card p-6 text-muted">
          Name an outfit, then type its pieces. Anything new is added to the
          packing list for you, and each piece shows whether it’s packed.
        </p>
      )}
      {outfits.map((outfit) => (
        <OutfitCard
          key={outfit.id}
          outfit={outfit}
          people={people}
          activities={activities}
          packingItems={packingItems}
          spaceKey={spaceKey}
        />
      ))}
    </div>
  );
}
