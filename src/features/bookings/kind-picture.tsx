import Image, { type StaticImageData } from "next/image";
import { OBJECTS } from "@/features/pictures/set";
import type { Only } from "./bookings";
import star from "./star.webp";

const PICTURES: Record<Exclude<Only, "missing"> | "all", StaticImageData> = {
  all: OBJECTS.outing,
  travel: OBJECTS.plane,
  stays: OBJECTS.stay,
  food: OBJECTS.meal,
  activities: star,
};

/** What a choice in the View panel holds. To book is an empty outline. */
export function KindPicture({ kind }: { kind: Only | "all" }) {
  return kind === "missing" ? (
    <span
      aria-hidden
      className="block h-[62%] w-[88%] rounded-[5px] border-2 border-dashed border-current"
    />
  ) : (
    <Image
      src={PICTURES[kind]}
      alt=""
      unoptimized
      className="size-full object-contain"
    />
  );
}
