import type { ReactNode } from "react";
import { TripPage } from "@/features/navigation/trip-frame";

/** The dressing room: a scene that runs under the bars to the screen's edges. */
export default function DressingLayout({ children }: { children: ReactNode }) {
  return <TripPage edge>{children}</TripPage>;
}
