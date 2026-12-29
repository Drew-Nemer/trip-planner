import { cn } from "@/lib/utils";
import type { ObjectDrawing } from "./objects";

/** The drawing of a small thing. It keeps its own shape in whatever box. */
export function ObjectPicture({
  drawing: { image },
  size,
  label = "",
  className,
}: {
  drawing: ObjectDrawing;
  /** The side of its square box, in pixels, where no class says it. */
  size?: number;
  label?: string;
  className?: string;
}) {
  return (
    // biome-ignore lint/performance/noImgElement: small drawings that ship with the app
    <img
      src={image.src}
      alt={label}
      width={size ?? image.width}
      height={size ?? image.height}
      draggable={false}
      className={cn("object-contain", className)}
    />
  );
}
