import type { ReactNode } from "react";
import { TripPage } from "@/features/navigation/trip-frame";
import styles from "@/features/outfits/wardrobe/wardrobe.module.css";

/** The room the wardrobe stands in: it runs under the bars, to every edge. */
export default function WardrobeLayout({ children }: { children: ReactNode }) {
  return (
    <TripPage edge>
      <div className={styles.room}>{children}</div>
    </TripPage>
  );
}
