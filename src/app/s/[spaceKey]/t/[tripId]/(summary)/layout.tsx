import type { ReactNode } from "react";
import { TripPage } from "@/features/navigation/trip-frame";

/** The sheet lies on the trip's own landscape, which fills the screen. */
export default function SummaryLayout({ children }: { children: ReactNode }) {
  return <TripPage edge>{children}</TripPage>;
}
