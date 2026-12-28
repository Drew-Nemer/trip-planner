"use client";

import { ImageOff } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const SHAPE = {
  portrait: "aspect-[4/5]",
  square: "aspect-square",
  landscape: "aspect-[3/2]",
} as const;

/**
 * A photo somebody added: an inspiration picture for an outfit, a photo
 * spot, a place. It holds its shape from the first moment, so the page does
 * not jump when the picture arrives, shows a gray shape while it loads, and
 * says so plainly if it cannot be shown.
 *
 * Photos are for real pictures only. A piece of clothing is drawn by the
 * figure, a category is an icon, a person is their avatar. Like the tiles
 * in the tray, a photo has square corners and a hairline, and no caption
 * unless the caption says something the picture does not.
 */
export function Photo({
  src,
  alt,
  shape = "portrait",
  className,
}: {
  src: string;
  /** What the picture shows, for someone who cannot see it. */
  alt: string;
  shape?: keyof typeof SHAPE;
  className?: string;
}) {
  const [state, setState] = useState<"loading" | "shown" | "broken">("loading");

  return (
    <span
      className={cn(
        "relative block w-full overflow-hidden border border-border bg-background",
        SHAPE[shape],
        className,
      )}
    >
      {state === "loading" && (
        <Skeleton aria-hidden className="absolute inset-0 rounded-none" />
      )}
      {state === "broken" ? (
        <span className="absolute inset-0 grid place-content-center justify-items-center gap-1.5 p-3 text-center text-[13px] text-muted-foreground">
          <ImageOff className="size-5" aria-hidden />
          {alt}
        </span>
      ) : (
        // biome-ignore lint/performance/noImgElement: people paste picture addresses from any site, which next/image cannot be set up for ahead of time
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setState("shown")}
          onError={() => setState("broken")}
          ref={(img) => {
            // A picture that arrived, or failed, before this code woke up
            // never fires onLoad or onError, so its outcome is read here.
            if (img?.complete)
              setState(img.naturalWidth > 0 ? "shown" : "broken");
          }}
          className={cn(
            "absolute inset-0 size-full object-cover transition-opacity duration-200",
            state === "shown" ? "opacity-100" : "opacity-0",
          )}
        />
      )}
    </span>
  );
}

/** Photos side by side with thin gaps and no frames around the group. */
export function PhotoGrid({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid grid-cols-3 gap-1.5 sm:grid-cols-4", className)}>
      {children}
    </div>
  );
}
