import type { ReactNode } from "react";
import { TripPage } from "@/features/navigation/trip-frame";

/** The pets' page is a scene that runs to the edges of the screen. */
export default function PetsLayout({ children }: { children: ReactNode }) {
  return <TripPage edge>{children}</TripPage>;
}
