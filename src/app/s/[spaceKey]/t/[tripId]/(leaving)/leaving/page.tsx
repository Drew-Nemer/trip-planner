import type { Metadata } from "next";
import { Checkout } from "@/features/leaving/checkout";
import { getCheckout } from "@/features/leaving/page-data";
import { readDay } from "@/features/navigation/trip-views";
import { PlanPanels } from "@/features/plan-panel/plan-panels";
import { routes } from "@/lib/routes";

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
  const { leavingDays, ...checkout } = await getCheckout(spaceKey, tripId, {
    day: readDay(day),
    fromPacking: from === "packing",
  });
  return (
    <PlanPanels spaceKey={spaceKey} tripId={tripId}>
      <Checkout key={checkout.leaving.day} {...checkout} />
      {/* Never seen or read out. The phone keeps every page it finds a link
          to, so checking out on the last day works without signal too. */}
      <div hidden>
        {leavingDays.map((one) => (
          <a key={one} href={routes.leaving(spaceKey, tripId, { day: one })}>
            {one}
          </a>
        ))}
      </div>
    </PlanPanels>
  );
}
