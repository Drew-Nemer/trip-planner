import type { ReactNode } from "react";
import { TripFrame } from "@/features/navigation/trip-frame";

/** The pages that read as pages: a column on a calm surface, in the frame. */
export default async function TripLayout({
  params,
  children,
}: {
  params: Promise<{ spaceKey: string; tripId: string }>;
  children: ReactNode;
}) {
  return <TripFrame {...(await params)}>{children}</TripFrame>;
}
