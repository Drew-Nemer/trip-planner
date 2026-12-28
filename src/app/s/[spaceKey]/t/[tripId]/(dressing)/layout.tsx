import type { ReactNode } from "react";
import { TripFrame } from "@/features/navigation/trip-frame";

/** The dressing room: a scene that runs under the bars to the screen's edges. */
export default async function DressingLayout({
  params,
  children,
}: {
  params: Promise<{ spaceKey: string; tripId: string }>;
  children: ReactNode;
}) {
  return (
    <TripFrame edge {...(await params)}>
      {children}
    </TripFrame>
  );
}
