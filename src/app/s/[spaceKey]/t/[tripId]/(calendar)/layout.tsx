import type { ReactNode } from "react";
import { TripPage } from "@/features/navigation/trip-frame";

/** The calendar: its days under one sky, to the edges of the screen. */
export default function CalendarLayout({ children }: { children: ReactNode }) {
  return <TripPage edge>{children}</TripPage>;
}
