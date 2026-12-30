"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { suitcase } from "@/features/support/objects";
import { SCENE_BUTTON, ScenePage } from "@/features/support/scene-page";
import { useSeenTrip } from "@/features/support/seen-trip";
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
  const seen = useSeenTrip(tripId);
  return (
    <ScenePage
      scene={seen?.scene}
      strip={seen?.name}
      objects={[{ picture: suitcase, width: 230 }]}
      title="This outfit isn’t here any more"
      actions={
        <Link href={routes.outfits(spaceKey, tripId)} className={SCENE_BUTTON}>
          All outfits
        </Link>
      }
    >
      What was in it is still on the packing list.
    </ScenePage>
  );
}
