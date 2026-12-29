import type { ReactNode } from "react";
import { frost } from "@/components/kit/day";
import { SceneryPicture } from "@/features/pictures/scenery-picture";
import { cn } from "@/lib/utils";

/**
 * How the profile is laid out: the countryside behind everything, the
 * household standing in it, and what they own on one frosted panel. The
 * panel is under them on a phone and beside them on a computer, where they
 * stay in view while it scrolls. The same while it loads.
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
    <main className="relative flex min-w-0 flex-1 flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_27rem]">
      <div className="fixed inset-x-0 top-0 h-lvh">
        <SceneryPicture scene="countryside" />
      </div>
      {strip}
      {people}
      <div
        className={cn(
          frost("open"),
          "relative mx-2.5 mb-[calc(0.625rem+env(safe-area-inset-bottom))] rounded-[1.375rem] px-5 sm:mx-auto sm:w-[calc(100%-1.25rem)] sm:max-w-2xl lg:mx-0 lg:mt-[calc(var(--frame-top)+0.625rem)] lg:mb-3 lg:w-auto lg:self-start lg:[margin-inline-end:0.75rem]",
        )}
      >
        {children}
      </div>
    </main>
  );
}
