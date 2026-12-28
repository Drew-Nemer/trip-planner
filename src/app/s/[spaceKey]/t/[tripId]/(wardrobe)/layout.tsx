import type { ReactNode } from "react";
import { TripFrame } from "@/features/navigation/trip-frame";
import styles from "@/features/outfits/wardrobe/wardrobe.module.css";

/** The room the wardrobe stands in: it runs under the bars, to every edge. */
export default async function WardrobeLayout({
  params,
  children,
}: {
  params: Promise<{ spaceKey: string; tripId: string }>;
  children: ReactNode;
}) {
  return (
    <TripFrame {...(await params)} edge>
      <div className={styles.room}>{children}</div>
    </TripFrame>
  );
}
