import type { ReactNode } from "react";
import { TripPage } from "@/features/navigation/trip-frame";

/** Packing is a scene that runs to the edges of the screen, in the frame. */
export default function PackingLayout({ children }: { children: ReactNode }) {
  return <TripPage edge>{children}</TripPage>;
}
