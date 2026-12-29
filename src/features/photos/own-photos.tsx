"use client";

import Image, { type StaticImageData } from "next/image";
import { createContext, type ReactNode, useContext } from "react";
import { cn } from "@/lib/utils";

/** The address of each plan's own photo, for the plans that have one. */
export type PhotoAddresses = Readonly<Record<string, string>>;

const Photos = createContext<PhotoAddresses>({});

/**
 * Put once around a page, so every place on it that shows a plan can show the
 * plan's own photo without being handed it.
 */
export function OwnPhotos({
  photos,
  children,
}: {
  photos: PhotoAddresses;
  children: ReactNode;
}) {
  return <Photos value={photos}>{children}</Photos>;
}

/** Where a plan's own photo is, or null when our drawing stands for it. */
export function useOwnPhoto(planId: string): string | null {
  return useContext(Photos)[planId] ?? null;
}

/**
 * The plan's own photo in place of whatever is drawn for it, which is given
 * as the children and stays when there is no photo. The plan's name is always
 * beside it, so neither is read out.
 */
export function PhotoInstead({
  planId,
  className,
  children,
}: {
  planId: string;
  /** How the photo looks. The drawing keeps its own. */
  className?: string;
  children: ReactNode;
}) {
  const photo = useOwnPhoto(planId);
  if (!photo) return children;
  return (
    // biome-ignore lint/performance/noImgElement: private and already small, so it must not pass through the picture service
    <img
      src={photo}
      alt=""
      // A long trip can have many, and each is only needed once it's near.
      loading="lazy"
      decoding="async"
      draggable={false}
      className={cn("object-cover", className)}
    />
  );
}

/** The small picture of a plan: a print of its own photo, else our drawing. */
export function PlanImage({
  planId,
  drawing,
  className,
}: {
  planId: string;
  drawing: StaticImageData;
  /** Its size and margins, such as "size-10.5 shrink-0". */
  className: string;
}) {
  return (
    <PhotoInstead
      planId={planId}
      className={cn(
        "rounded-lg border-2 border-white bg-white shadow-[0_1px_4px_rgb(20_40_55/0.32)]",
        className,
      )}
    >
      <Image
        src={drawing}
        alt=""
        unoptimized
        className={cn("object-contain", className)}
      />
    </PhotoInstead>
  );
}
