"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { readLeft } from "@/features/navigation/reopen";
import { LEFT_KEY } from "@/features/navigation/reopen-app";
import { readStored } from "@/features/navigation/storage";
import { routes } from "@/lib/routes";

const never = () => () => {};

/** Leads back to the page of the trip that was open before this one. */
export function CloseToTrip({
  spaceKey,
  tripId,
  home,
}: {
  spaceKey: string;
  tripId: string;
  /** Where the trip opens when none of its pages was. */
  home: string;
}) {
  const inTrip = routes.trip(spaceKey, tripId);
  const left = useSyncExternalStore(
    never,
    () => readLeft(readStored("localStorage", LEFT_KEY))?.href,
    () => undefined,
  );
  return (
    <Link
      href={left?.startsWith(inTrip) ? left : home}
      aria-label="Close"
      className="press grid size-11 shrink-0 place-items-center rounded-2xl hover:bg-secondary"
    >
      <X className="size-5" aria-hidden />
    </Link>
  );
}
