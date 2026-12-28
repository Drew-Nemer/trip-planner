import { MapPin, Navigation } from "lucide-react";
import Link from "next/link";
import { Hanger } from "@/components/icons";
import type { PlanView } from "./plan-view";

/** The map, the way there and what to wear, as small links under a plan. */
export function PlanLinks({
  plan,
  directions,
}: {
  plan: PlanView;
  directions?: boolean;
}) {
  const place = directions ? plan.directionsHref : plan.mapHref;
  if (!place && plan.outfits.length === 0) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {place && (
        <a href={place} target="_blank" rel="noreferrer" className="plan-link">
          {directions ? (
            <Navigation className="size-4 shrink-0" aria-hidden />
          ) : (
            <MapPin className="size-4 shrink-0" aria-hidden />
          )}
          {directions ? "Directions" : "Map"}
        </a>
      )}
      {plan.outfits.map((outfit) => (
        <Link key={outfit.id} href={outfit.href} className="plan-link">
          <Hanger className="size-4 shrink-0" aria-hidden />
          <span className="max-w-40 truncate">{outfit.name}</span>
        </Link>
      ))}
    </div>
  );
}
