"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { OBJECTS } from "@/features/pictures/set";
import { ScenePage } from "@/features/support/scene-page";
import { routes } from "@/lib/routes";

/**
 * The trip is there, but the look or day the address names is not, often
 * because the other person deleted it. The trip's bar stays on screen.
 */
export default function NotFound() {
  const { spaceKey, tripId, outfitId } = useParams<{
    spaceKey: string;
    tripId: string;
    outfitId?: string;
  }>();
  return (
    <ScenePage
      object={outfitId ? OBJECTS.shopping : OBJECTS.tour}
      title={
        outfitId ? "This look isn’t here any more" : "Nothing on this page"
      }
      actions={
        outfitId ? (
          <Link
            href={routes.outfits(spaceKey, tripId)}
            className="btn btn-primary"
          >
            All looks
          </Link>
        ) : (
          <Link
            href={routes.trip(spaceKey, tripId)}
            className="btn btn-primary"
          >
            Go to the trip
          </Link>
        )
      }
    >
      <p>
        {outfitId
          ? "Someone who shares the trip may have deleted it. What was in it is still on the packing list."
          : "The link may be old, or missing a few characters. The rest of the trip is where you left it."}
      </p>
    </ScenePage>
  );
}
