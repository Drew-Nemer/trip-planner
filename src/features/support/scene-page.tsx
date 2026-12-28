import type { StaticImageData } from "next/image";
import type { ReactNode } from "react";
import { DARK_SCENE, frost } from "@/components/kit/day";
import type { Light } from "@/features/pictures/scene-files";
import type { Scene } from "@/features/pictures/scenery";
import { SceneryPicture } from "@/features/pictures/scenery-picture";
import { cn } from "@/lib/utils";

/** What stands behind the words until the picture arrives, or if it can't. */
const SKY: Record<Light, string> = {
  day: "bg-linear-to-b from-[#cfe0ea] to-[#eef3f7]",
  evening: "bg-linear-to-b from-[#6f7fa6] to-[#d9d3dc]",
};

/**
 * A page that says one thing: what happened, and the way on. It stands in the
 * trip's own scenery with one object, so a page nobody hoped to see still
 * belongs to the trip. Used for errors, missing pages and dead links.
 *
 * It fills whatever it is put in, and keeps clear of the bars when it stands
 * inside a trip's frame.
 */
export function ScenePage({
  scene = "snowy-mountains",
  light = "day",
  object,
  title,
  children,
  actions,
}: {
  scene?: Scene;
  light?: Light;
  object: StaticImageData;
  title: string;
  /** One or two sentences: what happened, and that nothing is lost. */
  children: ReactNode;
  /** The way on. The first is the black button, any others are quiet. */
  actions: ReactNode;
}) {
  return (
    <main
      data-edge
      className={cn(
        "group/page relative isolate flex min-w-0 flex-1 flex-col items-center justify-center overflow-hidden px-4 pt-[calc(var(--frame-top)+1rem)] pb-[calc(var(--frame-bottom)+1.5rem)]",
        SKY[light],
        light === "evening" && DARK_SCENE,
      )}
    >
      <SceneryPicture
        scene={scene}
        light={light}
        className="fixed inset-0 -z-10 size-full"
      />
      {/* biome-ignore lint/performance/noImgElement: a small drawing that ships with the app */}
      <img
        src={object.src}
        alt=""
        aria-hidden
        draggable={false}
        className="pointer-events-none relative z-10 -mb-5 h-32 w-auto object-contain drop-shadow-lg select-none sm:h-40 [@media(max-height:30rem)]:h-20"
      />
      <div
        className={cn(
          frost("open"),
          "flex w-full max-w-sm flex-col gap-2 rounded-3xl px-5 pt-8 pb-5 text-center",
        )}
      >
        <h1 className="font-display text-[1.75rem] leading-8 text-balance">
          {title}
        </h1>
        <div className="text-[15px] leading-6 text-pretty text-muted-foreground">
          {children}
        </div>
        <div className="mt-3 flex flex-col gap-2">{actions}</div>
      </div>
    </main>
  );
}
