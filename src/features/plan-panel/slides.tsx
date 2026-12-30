"use client";

import { MapPin } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";

export type Slide = {
  key: "photo" | "picture" | "map";
  /** For the mark that goes to it: "Map". */
  label: string;
  /** Drawn only once it has been looked at, so nothing is fetched for it. */
  content: (seen: boolean) => ReactNode;
};

/**
 * The top of an opened plan, to swipe through: photo, picture, map. One small
 * mark for each says where you are, and the map's is a pin. The marks are
 * buttons, for a mouse and a keyboard.
 */
export function Slides({
  slides,
  pale,
  isTall,
  children,
}: {
  slides: Slide[];
  /** The colour is gone from a plan that was skipped. */
  pale: boolean;
  /** Somebody stands in it, and what they wear should be seen. */
  isTall: boolean;
  /** Laid over whichever one shows, such as the buttons in its corners. */
  children?: ReactNode;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const [seen, setSeen] = useState<ReadonlySet<string>>(
    () => new Set(slides.slice(0, 1).map((slide) => slide.key)),
  );
  const current = Math.min(at, slides.length - 1);
  const onMap = slides[current].key === "map";

  const look = (index: number) => {
    setAt(index);
    const { key } = slides[index];
    setSeen((before) => (before.has(key) ? before : new Set(before).add(key)));
  };
  const goTo = (index: number) => {
    const box = track.current;
    if (!box) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.scrollTo({
      left: index * box.clientWidth,
      behavior: calm ? "auto" : "smooth",
    });
  };

  return (
    <div className={`relative ${isTall ? "h-[212px]" : "h-[172px]"}`}>
      <div
        ref={track}
        className={`flex h-full rounded-t-[27px] snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] ${
          pale
            ? "opacity-50 brightness-[1.12] contrast-[0.8] grayscale-[0.85]"
            : ""
        }`}
        onScroll={(event) => {
          const { scrollLeft, clientWidth } = event.currentTarget;
          if (clientWidth === 0) return;
          const index = Math.round(scrollLeft / clientWidth);
          if (index !== current && slides[index]) look(index);
        }}
      >
        {slides.map(({ key, content }, index) => (
          <div
            key={key}
            // What has been swiped away is not to be tabbed into.
            inert={index !== current}
            className="relative h-full w-full shrink-0 snap-center snap-always overflow-hidden"
          >
            {content(seen.has(key))}
          </div>
        ))}
      </div>
      {slides.length > 1 && (
        <div
          className={`absolute flex h-[22px] items-center rounded-full bg-[#111114]/42 px-1 text-white ${
            onMap
              ? "right-3.5 bottom-6"
              : "bottom-2.5 left-1/2 -translate-x-1/2"
          }`}
        >
          {slides.map(({ key, label }, index) => {
            const on = index === current;
            return (
              <button
                key={key}
                type="button"
                aria-label={label}
                aria-current={on || undefined}
                // Looks small, reaches a fingertip's height.
                className="relative grid h-[22px] min-w-6 cursor-pointer place-items-center px-0.5 before:absolute before:inset-x-0 before:-inset-y-[11px]"
                onClick={() => goTo(index)}
              >
                {key === "map" ? (
                  <MapPin
                    className={on ? "size-[17px]" : "size-3.5 opacity-70"}
                    strokeWidth={2.4}
                    aria-hidden
                  />
                ) : (
                  <span
                    className={`h-[7px] rounded-full bg-white transition-[width] ${on ? "w-[18px]" : "w-[7px] opacity-60"}`}
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
      {children}
    </div>
  );
}
