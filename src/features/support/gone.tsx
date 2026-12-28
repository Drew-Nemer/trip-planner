"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import type { ReactNode } from "react";
import { InviteLinkBox } from "@/components/invite-link-box";
import { ForgetSpace } from "@/components/resume-link";
import { OBJECTS } from "@/features/pictures/set";
import { routes } from "@/lib/routes";
import { ScenePage } from "./scene-page";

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

  if (tripId) {
    return (
      <ScenePage
        object={OBJECTS.suitcase}
        title="This trip isn’t here any more"
        actions={
          <Link href={routes.space(spaceKey)} className="btn btn-primary">
            All your trips
          </Link>
        }
      >
        <p>
          Someone who shares it with you may have deleted it, or the link is
          missing a few characters.
        </p>
      </ScenePage>
    );
  }

  return (
    <ScenePage
      light="evening"
      object={OBJECTS.stay}
      title="This link doesn’t open anything"
      actions={
        <>
          <ForgetSpace spaceKey={spaceKey} />
          <InviteLinkBox plain />
          {signIn}
          <Link href="/" className="btn btn-quiet">
            Go to the start page
          </Link>
        </>
      }
    >
      <p>
        It may have been replaced by a newer one, or lost a few characters on
        the way. Ask whoever sent it for the link again.
      </p>
    </ScenePage>
  );
}
