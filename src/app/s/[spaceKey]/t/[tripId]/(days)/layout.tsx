import type { ReactNode } from "react";
import { TripFrame } from "@/features/navigation/trip-frame";

/** The day list: every day under its own sky, to the edges of the screen. */
export default async function DaysLayout({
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
