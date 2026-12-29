import type { ReactNode } from "react";
import { TITLE_BAR } from "@/features/navigation/title-bar-style";
import type { Scene } from "@/features/pictures/scenery";
import { SceneryPicture } from "@/features/pictures/scenery-picture";
import { Stars } from "@/features/sky/decor";
import { cn } from "@/lib/utils";

/** The one button of a scene page. White at night, black by day. */
export const SCENE_BUTTON =
  "press inline-flex min-h-14.5 w-full cursor-pointer items-center justify-center gap-2.5 rounded-[1.1875rem] bg-primary px-8 text-[1.0625rem] font-bold text-primary-foreground shadow-[0_16px_30px_-12px_rgb(30_25_60/0.55)] disabled:cursor-default group-data-night/scene:bg-white group-data-night/scene:text-[#111114] md:w-auto";
/** The second choice: plain text right under the button. */
export const SCENE_QUIET =
  "inline-flex min-h-11.5 cursor-pointer items-center justify-center px-4 text-base font-semibold underline-offset-4 hover:underline";

/** An object and how wide it stands on a phone, in pixels. */
type Standing = {
  picture: { src: string; width: number; height: number };
  width: number;
};

/**
 * A page that says one thing: what happened, and the way on. One large object
 * stands on the ground of the trip's own scenery, with two short lines on the
 * sky and one button, so a page nobody hoped to see still belongs to the
 * trip. Used for errors, missing pages and dead links.
 *
 * It fills whatever it is put in, and keeps clear of the bars when it stands
 * inside a trip's frame. Drawn in design/supporting.
 */
export function ScenePage({
  scene = "mountains",
  night = false,
  objects,
  strip,
  title,
  children,
  actions,
  inside = false,
}: {
  scene?: Scene;
  /** For a page about a door that stays shut: no signal, a dead link. */
  night?: boolean;
  /** What stands on the ground, from left to right. Most pages have one. */
  objects: Standing[];
  /** The trip's name, for the strip a phone has at the top of its pages. */
  strip?: string;
  title: string;
  /** One line: what it means for her. Never more than two on a phone. */
  children: ReactNode;
  /** `SCENE_BUTTON` first, then one or two of `SCENE_QUIET`. */
  actions: ReactNode;
  /** Inside a page of a trip (`TripPage edge`), which is a `<main>` itself. */
  inside?: boolean;
}) {
  const Whole = inside ? "div" : "main";
  return (
    <Whole
      data-edge
      data-night={night || undefined}
      className="group/scene relative isolate flex min-w-0 flex-1 flex-col overflow-hidden px-6 pt-[calc(var(--frame-top)+1.125rem)] pb-[calc(var(--frame-bottom)+1.25rem)] data-night:text-white md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:grid-rows-[1fr_auto_auto] md:gap-x-10 md:px-[9.4vw] md:pb-[12vh]"
    >
      {night ? <NightScene /> : <DayScene scene={scene} />}
      {strip && (
        <div
          className={cn(
            TITLE_BAR,
            "max-md:fixed max-md:inset-x-2.5 max-md:mx-0 group-data-night/scene:border-white/20 group-data-night/scene:bg-[#15163c]/60 md:hidden",
          )}
        >
          <span className="title-page truncate text-2xl/7">{strip}</span>
        </div>
      )}
      <div className="text-center md:col-start-1 md:row-start-2 md:text-left">
        <h1 className="title-page text-[2.125rem]/[2.375rem] text-balance md:text-[3.25rem]/[3.5rem]">
          {title}
        </h1>
        <div className="mx-auto mt-2 max-w-80 text-base/[1.375rem] font-semibold text-pretty md:mx-0 md:mt-3 md:max-w-md">
          {children}
        </div>
      </div>
      <div className="flex flex-1 items-end justify-center pt-4 pb-11 [--tallest:calc(100dvh-28rem)] md:[--tallest:55dvh] md:col-start-2 md:row-span-3 md:row-start-1 md:pb-0">
        {objects.map(({ picture, width }) => (
          <div key={picture.src} className="relative">
            <span
              aria-hidden
              className="absolute inset-x-0 bottom-0 aspect-[100/18] translate-y-[42%] bg-[radial-gradient(closest-side,rgb(60_44_50/0.4),transparent)]"
            />
            {/* biome-ignore lint/performance/noImgElement: a small drawing that ships with the app */}
            <img
              src={picture.src}
              width={picture.width}
              height={picture.height}
              style={{
                width: `min(${width}px, max(0px, var(--tallest) * ${picture.width / picture.height}))`,
              }}
              alt=""
              aria-hidden
              draggable={false}
              className="pointer-events-none relative h-auto select-none"
            />
          </div>
        ))}
      </div>
      <div className="flex flex-col items-center md:col-start-1 md:row-start-3 md:mt-5 md:flex-row md:gap-2">
        {actions}
      </div>
    </Whole>
  );
}

function DayScene({ scene }: { scene: Scene }) {
  return (
    <div aria-hidden className="fixed inset-0 -z-10 bg-[#e6eff4]">
      <SceneryPicture
        // A picture of its own for each place, so a new one fades in.
        key={scene}
        scene={scene}
        className="scene-arrives absolute inset-0 size-full"
      />
      <div className="absolute inset-x-0 top-0 h-82 bg-linear-to-b from-[rgb(246_250_252/0.72)] to-transparent md:hidden" />
      <div className="absolute inset-x-0 bottom-0 hidden h-3/5 bg-linear-to-t from-[rgb(246_250_252/0.72)] to-transparent md:block" />
    </div>
  );
}

/**
 * The mountains at night. The ground takes over in the color they end in. The
 * two pictures are the ones the offline script keeps on the phone, so this
 * page is whole without a connection too.
 */
function NightScene() {
  return (
    <div
      aria-hidden
      className="fixed inset-0 -z-10 bg-linear-to-b from-[#15163c] to-[#2a2b68] to-55%"
    >
      <Stars className="inset-x-0 top-48 h-40 w-full md:top-24 md:h-52" />
      <div className="absolute inset-x-0 top-[29.8rem] bottom-0 bg-linear-to-b from-[#4c54a3] via-[#7f89c9] via-15% to-[#5a62ae] md:top-[calc(50vh-13rem+max(16.5rem,20.3vw)-1px)] md:from-[#545fa9]" />
      {/* Drawn as a background, so a picture that didn't come leaves plain sky. */}
      <div className="absolute inset-x-0 top-53.5 h-66 bg-[url(/offline/night.webp)] bg-size-[100%_100%] md:top-[calc(50vh-13rem)] md:h-[max(16.5rem,20.3vw)] md:bg-[url(/offline/night-wide.webp)] md:bg-cover md:bg-center" />
    </div>
  );
}
