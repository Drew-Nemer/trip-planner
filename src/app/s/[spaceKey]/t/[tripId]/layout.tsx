import type { ReactNode } from "react";
import { TripFrame } from "@/features/navigation/trip-frame";

/** One frame for the whole trip, so its bar stays while the pages change. */
export default async function TripLayout({
  params,
  children,
}: {
  params: Promise<{ spaceKey: string; tripId: string }>;
  children: ReactNode;
}) {
  return <TripFrame {...(await params)}>{children}</TripFrame>;
}
