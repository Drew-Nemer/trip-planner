import type { Metadata } from "next";
import { Checkout } from "@/features/leaving/checkout";
import { getCheckout } from "@/features/leaving/page-data";
import { readDay } from "@/features/navigation/trip-views";
import { PlanPanels } from "@/features/plan-panel/plan-panels";

export const metadata: Metadata = { title: "Leaving" };

export default async function LeavingPage({
  params,
  searchParams,
}: {
  params: Promise<{ spaceKey: string; tripId: string }>;
  searchParams: Promise<{ day?: string; from?: string }>;
}) {
  const { spaceKey, tripId } = await params;
  const { day, from } = await searchParams;
  const checkout = await getCheckout(spaceKey, tripId, {
    day: readDay(day),
    fromPacking: from === "packing",
  });
  return (
    <PlanPanels spaceKey={spaceKey} tripId={tripId}>
      <Checkout key={checkout.leaving.day} {...checkout} />
    </PlanPanels>
  );
}
