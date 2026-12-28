import type { ReactNode } from "react";
import { TripPage } from "@/features/navigation/trip-frame";

/** The day list: every day under its own sky, to the edges of the screen. */
export default function DaysLayout({ children }: { children: ReactNode }) {
  return <TripPage edge>{children}</TripPage>;
}
