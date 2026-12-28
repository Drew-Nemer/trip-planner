import type { ReactNode } from "react";
import { TripFrame } from "@/features/navigation/trip-frame";

/** The pages that are a scene: the trip's landscape fills the whole screen. */
export default async function BoardLayout({
  params,
  children,
}: {
  params: Promise<{ spaceKey: string; tripId: string }>;
  children: ReactNode;
}) {
  return (
    <TripFrame {...(await params)} edge>
      {children}
    </TripFrame>
  );
}
