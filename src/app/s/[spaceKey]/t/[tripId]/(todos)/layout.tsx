import type { ReactNode } from "react";
import { TripPage } from "@/features/navigation/trip-frame";

/** The to-dos lie on the trip's scenery, which is all there is once done. */
export default function TodosLayout({ children }: { children: ReactNode }) {
  return <TripPage edge>{children}</TripPage>;
}
