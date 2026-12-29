import type { ReactNode } from "react";
import { frost } from "@/components/kit/day";
import { cn } from "@/lib/utils";
import type { Scene } from "./scenery";
import { SceneryPicture } from "./scenery-picture";

/** The button around whatever stands in the scene, its name under it. */
export const STANDS =
  "press flex cursor-pointer flex-col items-center rounded-2xl focus-visible:outline-offset-4";

/** The soft shadow of whatever stands in the grass, at its feet. */
export const SHADOW =
  "relative before:absolute before:inset-x-[14%] before:h-[4%] before:min-h-2 before:rounded-[50%] before:bg-[rgb(34_58_40/0.4)] before:blur-[3px]";

/**
 * A page with a landscape behind everything, someone or something standing in
 * it, and one frosted panel about them. The panel is under them on a phone
 * and beside them on a computer, where they stay in view while it scrolls.
 */
export function SceneAndPanel({
  scene,
  low = false,
  stands,
  children,
}: {
  scene: Scene;
  /**
   * For what is much smaller than a person: it stands higher on a phone, so
   * the ground comes up to meet it.
   */
  low?: boolean;
  /** Who and what stands in it, on one line that slides sideways. */
  stands: ReactNode;
  /** What is on the panel. Without it the scene has the whole page. */
  children?: ReactNode;
}) {
  return (
    <div className="relative flex min-w-0 flex-1 flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_27rem]">
      <div
        className={cn(
          "fixed inset-x-0 h-lvh",
          low && children
            ? "-top-[17lvh] h-[117lvh] sm:-top-[25lvh] sm:h-[125lvh] lg:top-0 lg:h-lvh"
            : "top-0",
        )}
      >
        <SceneryPicture scene={scene} />
      </div>
      <div
        className={cn(
          "relative pt-[calc(var(--frame-top)+0.75rem)] lg:sticky lg:top-0 lg:h-dvh",
          !children && "max-lg:h-[62dvh]",
        )}
      >
        <div className="flex h-full items-end overflow-x-auto overscroll-x-contain px-4 pb-4 [scrollbar-width:none] lg:pb-[8dvh] [&::-webkit-scrollbar]:hidden">
          {stands}
        </div>
      </div>
      {children && (
        <div
          className={cn(
            frost("open"),
            "relative mx-2.5 rounded-[1.375rem] px-5 sm:mx-auto sm:w-[calc(100%-1.25rem)] sm:max-w-2xl lg:mx-0 lg:mt-[calc(var(--frame-top)+0.625rem)] lg:w-auto lg:self-start lg:[margin-inline-end:0.75rem]",
          )}
        >
          {children}
        </div>
      )}
    </div>
  );
}
