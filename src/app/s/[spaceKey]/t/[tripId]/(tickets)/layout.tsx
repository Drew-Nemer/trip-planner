import type { ReactNode } from "react";
import { TripPage } from "@/features/navigation/trip-frame";

/** The bookings lie on the trip's own landscape, which fills the screen. */
export default function TicketsLayout({ children }: { children: ReactNode }) {
  return <TripPage edge>{children}</TripPage>;
}
