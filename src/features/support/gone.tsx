"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import type { ReactNode } from "react";
import { ForgetSpace } from "@/components/resume-link";
import { routes } from "@/lib/routes";
import { key, suitcase } from "./objects";
import { SCENE_BUTTON, SCENE_QUIET, ScenePage } from "./scene-page";
import { useSeenTrip } from "./seen-trip";

/**
 * Two things end here: a trip that was deleted, often by the other person
 * while it was open, and a household link that opens nothing any more. The
 * address tells them apart. It never says whether a household exists, since
 * whoever reads this may not belong to it.
 */
export function Gone({ signIn }: { signIn: ReactNode }) {
  const { spaceKey, tripId } = useParams<{
    spaceKey: string;
    tripId?: string;
  }>();
  const seen = useSeenTrip(tripId);

  if (tripId) {
    return (
      <ScenePage
        scene={seen?.scene}
        objects={[{ picture: suitcase, width: 230 }]}
        // A trip that was open here once was deleted. Any other address may
        // as well have been cut short.
        title={seen ? `${seen.name} was deleted` : "This trip isn’t here"}
        actions={
          <Link href={routes.space(spaceKey)} className={SCENE_BUTTON}>
            Your trips
          </Link>
        }
      >
        {seen
          ? "Your other trips are where you left them."
          : "It may have been deleted, or the link was cut short."}
      </ScenePage>
    );
  }

  return (
    <ScenePage
      night
      objects={[{ picture: key, width: 198 }]}
      title="This link has stopped working"
      actions={
        <>
          <ForgetSpace spaceKey={spaceKey} />
          {signIn}
          {/* The start page has the box for a newer link. */}
          <Link href="/" className={signIn ? SCENE_QUIET : SCENE_BUTTON}>
            Start page
          </Link>
        </>
      }
    >
      Ask whoever sent it for a new one.
    </ScenePage>
  );
}
