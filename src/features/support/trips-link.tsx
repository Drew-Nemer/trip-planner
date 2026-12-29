"use client";

import Link from "next/link";
import { useLastSpace } from "@/components/resume-link";
import { routes } from "@/lib/routes";

/** The black button back to the trips last opened on this device, if any. */
export function TripsLink() {
  const spaceKey = useLastSpace();
  if (!spaceKey) return null;
  return (
    <Link href={routes.space(spaceKey)} className="btn btn-primary">
      Back to your trips
    </Link>
  );
}
