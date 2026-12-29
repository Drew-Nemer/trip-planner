import { type ReactNode, useId } from "react";
import { ObjectPicture } from "@/features/packing/room/object-picture";
import { objectNamed } from "@/features/packing/room/objects";
import { GarmentPicture } from "../garment-picture/garment-picture";
import { garmentShapeFor } from "../garment-picture/shapes";
import type { CroquisSlot, Look, Shape } from "./croquis";
import { FigureDefs, onBlack, Piece } from "./croquis-figure";
import { lookWith } from "./details";
import { drawPicture, NECK_VIEW_BOX } from "./piece";

/**
 * A small picture of one piece as the figure would wear it: its own cut,
 * colour, pattern and material. Plain SVG, so it can sit in a list row, on a
 * tray tile or inside a button, at any size.
 */
export function LookPicture({
  look,
  size = 40,
  zoom,
  label,
  className,
}: {
  look: Look;
  /** The side of its square box, in pixels. */
  size?: number;
  /** "neck" shows the neckline close up, for choosing one. */
  zoom?: "neck";
  /** Said aloud by a screen reader. Leave out when the name is beside it. */
  label?: string;
  className?: string;
}) {
  const id = useId();
  const { shapes: drawn, viewBox } = drawPicture(look);
  const shapes = onBlack(drawn);
  const keyed = shapes.map((shape, order) => ({ shape, key: `s${order}` }));
  return (
    <svg
      viewBox={zoom === "neck" ? NECK_VIEW_BOX : viewBox}
      width={size}
      height={size}
      className={className}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <defs>
        <FigureDefs id={id} shapes={shapes} />
      </defs>
      {keyed.map(({ shape, key }) => (
        <Piece key={key} shape={shape} id={id} crisp />
      ))}
    </svg>
  );
}

/** A square of the piece's own cloth: its colour, pattern and material. */
export function Swatch({ look, size = 40 }: { look: Look; size?: number }) {
  const id = useId();
  const shape: Shape = {
    // Drawn over part of the figure's own space, so the pattern is the same
    // size here as it is on the clothes, seen from closer.
    d: "M90 120H142V172H90Z",
    fill: look.color,
    sketch: !look.colorKnown,
    print: look.print,
    material: look.material,
    line: "none",
  };
  return (
    <svg viewBox="90 120 52 52" width={size} height={size} aria-hidden="true">
      <defs>
        <FigureDefs id={id} shapes={[shape]} />
      </defs>
      <Piece shape={shape} id={id} crisp />
    </svg>
  );
}

/**
 * The picture for a piece known only by its name and where it is worn, with
 * any changes a person made. What the figure does not draw is shown as the small
 * thing it is, else as a flat drawing, and falls back to the caller's own icon, or nothing, when there is none.
 */
export function PiecePicture({
  name,
  slot,
  changes,
  size = 40,
  label,
  className,
  fallback = null,
}: {
  name: string;
  slot: CroquisSlot;
  /** What a person changed about the piece, as kept with it. */
  changes?: unknown;
  size?: number;
  label?: string;
  className?: string;
  /** Shown for a thing that has no drawing, such as a corkscrew. */
  fallback?: ReactNode;
}) {
  const look = lookWith(name, slot, changes);
  if (look)
    return (
      <LookPicture
        look={look}
        size={size}
        label={label}
        className={className}
      />
    );
  // A lipstick or a hairbrush looks here as it does in the bag.
  const thing = objectNamed(name);
  if (thing)
    return (
      <ObjectPicture
        drawing={thing}
        size={size}
        label={label}
        className={className}
      />
    );
  const shape = garmentShapeFor(name);
  return shape ? (
    <GarmentPicture
      shape={shape}
      size={size}
      label={label}
      className={className}
    />
  ) : (
    fallback
  );
}
