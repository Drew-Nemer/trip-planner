"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { OBJECTS } from "@/features/pictures/set";
import { ScenePage } from "@/features/support/scene-page";
import { routes } from "@/lib/routes";

/**
 * The trip is there, but the look the address names is not, often because
 * the other person deleted it. The trip's bar stays on screen.
 */
export default function NotFound() {
  const { spaceKey, tripId } = useParams<{
    spaceKey: string;
    tripId: string;
  }>();
  return (
    <ScenePage
      object={OBJECTS.shopping}
      title="This look isn’t here any more"
      actions={
        <Link
          href={routes.outfits(spaceKey, tripId)}
          className="btn btn-primary"
        >
          All looks
        </Link>
      }
    >
      <p>
        Someone who shares the trip may have deleted it. What was in it is still
        on the packing list.
      </p>
    </ScenePage>
  );
}
