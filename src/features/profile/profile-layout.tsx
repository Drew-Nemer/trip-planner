import type { ReactNode } from "react";
import { SceneAndPanel } from "@/features/pictures/scene-and-panel";

/**
 * How the profile is laid out: the household standing in the countryside, and
 * what they own on the panel. The same while it loads.
 */
export function ProfileLayout({
  strip,
  people,
  children,
}: {
  strip: ReactNode;
  people: ReactNode;
  /** What is on the panel. */
  children: ReactNode;
}) {
  return (
    <main className="flex min-w-0 flex-1 flex-col pb-[calc(0.625rem+env(safe-area-inset-bottom))]">
      {strip}
      <SceneAndPanel scene="countryside" stands={people}>
        {children}
      </SceneAndPanel>
    </main>
  );
}
