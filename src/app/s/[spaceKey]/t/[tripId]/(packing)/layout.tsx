import type { ReactNode } from "react";
import { TripFrame } from "@/features/navigation/trip-frame";

/** Packing is a scene that runs to the edges of the screen, in the frame. */
export default async function PackingLayout({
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
