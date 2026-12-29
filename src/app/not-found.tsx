import type { Metadata } from "next";
import Link from "next/link";
import { signpost } from "@/features/support/objects";
import { ScenePage } from "@/features/support/scene-page";
import { TripsLink } from "@/features/support/trips-link";

export const metadata: Metadata = { title: "Not found" };

/** An address the app doesn't have, such as one that was cut short. */
export default function NotFound() {
  return (
    <ScenePage
      object={signpost}
      title="Nothing at this address"
      actions={
        <>
          <TripsLink />
          <Link href="/" className="btn btn-quiet">
            Go to the start page
          </Link>
        </>
      }
    >
      <p>
        The link may be missing a few characters. Your trips are where you left
        them.
      </p>
    </ScenePage>
  );
}
