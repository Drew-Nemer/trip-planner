import type { ReactNode } from "react";
import { TripPage } from "@/features/navigation/trip-frame";

/** The pages that are a scene: the trip's landscape fills the whole screen. */
export default function ScenesLayout({ children }: { children: ReactNode }) {
  return <TripPage edge>{children}</TripPage>;
}
