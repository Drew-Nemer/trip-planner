import type { ReactNode } from "react";
import { WholeScreen } from "@/features/leaving/whole-screen";

/** Leaving a place takes the whole screen: there is one thing to do. */
export default function LeavingLayout({ children }: { children: ReactNode }) {
  return <WholeScreen>{children}</WholeScreen>;
}
