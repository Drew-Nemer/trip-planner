import type { ReactNode } from "react";
import { TripPage } from "@/features/navigation/trip-frame";

/** The map fills the whole screen, and the bars float on it. */
export default function MapLayout({ children }: { children: ReactNode }) {
  return <TripPage edge>{children}</TripPage>;
}
