"use client";

import Link from "next/link";
import { ActionButton } from "@/components/action-button";
import { useKnownSpaces } from "@/components/resume-link";
import { startSpace } from "@/features/spaces/actions";
import { ownOf } from "@/features/spaces/known";
import { routes } from "@/lib/routes";

/**
 * Starting on the start page. A device that has its own household already
 * starts a trip in it: a second, empty one beside it would only hide the
 * first. Everyone else gets a household and the first-time steps.
 */
export function StartPlanning({ children }: { children: string }) {
  const own = ownOf(useKnownSpaces());
  if (own) return <Link href={routes.newTrip(own.key)}>Plan a new trip</Link>;
  return (
    <ActionButton action={startSpace} className="">
      {children}
    </ActionButton>
  );
}
