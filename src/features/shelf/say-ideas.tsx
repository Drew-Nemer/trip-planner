"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { toast } from "@/components/kit/toast-store";
import { routes } from "@/lib/routes";
import { ideasSaid, PLACES } from "./came-as-ideas";
import { IDEAS_UP } from "./tray";

/**
 * After a trip was started with places to go back to: says where they are.
 * They wait without a day, so no page of the trip shows them by itself, and
 * they looked lost. It draws nothing.
 */
export function SayIdeas({
  spaceKey,
  tripId,
}: {
  spaceKey: string;
  tripId: string;
}) {
  const router = useRouter();
  useEffect(() => {
    const url = new URL(window.location.href);
    const says = ideasSaid(url.searchParams.get(PLACES));
    if (!says) return;
    toast(says, {
      action: {
        label: "Show",
        onClick: () =>
          router.push(`${routes.trip(spaceKey, tripId)}${IDEAS_UP}`),
      },
    });
    // Said once: not again after a reload, or on the way back.
    url.searchParams.delete(PLACES);
    window.history.replaceState(null, "", url);
  }, [router, spaceKey, tripId]);
  return null;
}
