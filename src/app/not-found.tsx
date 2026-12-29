import type { Metadata } from "next";
import { signpost } from "@/features/support/objects";
import { ScenePage } from "@/features/support/scene-page";
import { TripsLink } from "@/features/support/trips-link";

export const metadata: Metadata = { title: "Not found" };

/** An address the app doesn't have, such as one that was cut short. */
export default function NotFound() {
  return (
    <ScenePage
      objects={[{ picture: signpost, width: 250 }]}
      title="This page isn’t here"
      actions={<TripsLink />}
    >
      Nothing you saved is lost.
    </ScenePage>
  );
}
