"use client";

import { PageTrouble } from "@/features/support/page-trouble";

/** Here as well as above it, so the trip's own menu stays on screen. */
export default function TripError(props: {
  error: unknown;
  retry: () => void;
}) {
  return <PageTrouble {...props} framed />;
}
