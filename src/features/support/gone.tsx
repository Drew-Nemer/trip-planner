"use client";

import { Undo2 } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { type ReactNode, useEffect, useState, useTransition } from "react";
import { ForgetSpace } from "@/components/resume-link";
import { whatWasDeleted } from "@/features/copies/actions";
import { bringBack } from "@/features/copies/undo-delete";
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
  if (tripId) return <GoneTrip spaceKey={spaceKey} tripId={tripId} />;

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

/**
 * A trip that isn't there. When a copy of it was kept, one tap puts it back.
 * A trip that was open here once was deleted; without that and without a
 * copy, the address may as well have been cut short.
 */
function GoneTrip({ spaceKey, tripId }: { spaceKey: string; tripId: string }) {
  const seen = useSeenTrip(tripId);
  // Undefined until the answer is there, null when no copy has the trip.
  const [lost, setLost] =
    useState<Awaited<ReturnType<typeof whatWasDeleted>>>();
  const [pending, startTransition] = useTransition();
  useEffect(() => {
    let here = true;
    whatWasDeleted(spaceKey, tripId)
      .catch(() => null)
      .then((answer) => here && setLost(answer));
    return () => {
      here = false;
    };
  }, [spaceKey, tripId]);

  const name = lost?.name ?? seen?.name;
  // While it is looked up, the button already stands where it will be, so
  // nothing moves under a thumb.
  const canComeBack = lost || (lost === undefined && seen);
  return (
    <ScenePage
      scene={seen?.scene}
      objects={[{ picture: suitcase, width: 230 }]}
      title={name ? `${name} was deleted` : "This trip isn’t here"}
      actions={
        <>
          {canComeBack && (
            <button
              type="button"
              className={SCENE_BUTTON}
              disabled={!lost || pending}
              onClick={() => startTransition(() => bringBack(spaceKey, tripId))}
            >
              <Undo2 className="size-5" aria-hidden />
              {pending ? "Bringing it back…" : "Bring it back"}
            </button>
          )}
          <Link
            href={routes.space(spaceKey)}
            className={canComeBack ? SCENE_QUIET : SCENE_BUTTON}
          >
            Your trips
          </Link>
        </>
      }
    >
      {lost
        ? `It can come back until ${new Date(lost.until).toLocaleDateString(
            "en-US",
            { month: "long", day: "numeric" },
          )}.`
        : canComeBack
          ? "\u00a0"
          : name
            ? "Your other trips are where you left them."
            : "It may have been deleted, or the link was cut short."}
    </ScenePage>
  );
}
