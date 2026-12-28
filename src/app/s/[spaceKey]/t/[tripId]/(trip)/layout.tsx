import type { ReactNode } from "react";
import { TripPage } from "@/features/navigation/trip-frame";

/** The pages that read as pages: a column on a calm surface, in the frame. */
export default function PagesLayout({ children }: { children: ReactNode }) {
  return <TripPage>{children}</TripPage>;
}
