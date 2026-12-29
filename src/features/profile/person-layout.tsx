import type { ReactNode } from "react";
import { SceneryPicture } from "@/features/pictures/scenery-picture";

/**
 * One person on a screen of their own: them large in the countryside, how
 * they look on the panel under them. It fits the screen, so nothing scrolls
 * but the rows themselves. The same while it loads.
 */
export function PersonLayout({
  strip,
  children,
}: {
  strip: ReactNode;
  children?: ReactNode;
}) {
  return (
    <main className="flex h-dvh min-h-135 min-w-0 flex-1 flex-col pt-[calc(var(--frame-top)+0.625rem)] pb-[calc(0.625rem+env(safe-area-inset-bottom))]">
      <div className="fixed inset-x-0 top-0 h-lvh">
        <SceneryPicture scene="countryside" />
      </div>
      {strip}
      {children}
    </main>
  );
}
