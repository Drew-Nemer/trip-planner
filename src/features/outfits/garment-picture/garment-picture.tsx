import {
  GARMENT_SHAPES,
  GARMENT_VIEW_BOX,
  type GarmentPart,
  type GarmentShape,
} from "./shapes";

const INK = "var(--foreground)";
const PAPER = "var(--surface)";

/**
 * A garment drawn flat: an ink outline filled with the piece's own colour, or
 * with paper white when no colour is known. No shadow and no box behind it,
 * so it sits straight on the page. The outline keeps the same weight at every
 * size, and seams and buttons are left out when the picture is small.
 */
export function GarmentPicture({
  shape,
  color,
  size = 32,
  label,
  className,
}: {
  shape: GarmentShape;
  /** The piece's own colour, as a hex or any CSS colour. */
  color?: string;
  /** The side of its square box, in pixels. */
  size?: number;
  /** Said aloud by a screen reader. Leave out when the name is beside it. */
  label?: string;
  className?: string;
}) {
  const drawing = GARMENT_SHAPES[shape];
  const piece = color ?? PAPER;
  const fine = size >= 40;
  const part = (p: GarmentPart) => (
    <path
      key={p.d}
      d={p.d}
      fill={p.fill === "paper" ? PAPER : p.fill === "none" ? "none" : piece}
      vectorEffect="non-scaling-stroke"
    />
  );
  return (
    <svg
      viewBox={GARMENT_VIEW_BOX}
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label={label ?? shape}
      aria-hidden={label ? undefined : true}
      fill="none"
      stroke={INK}
      strokeWidth={1.5}
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {drawing.parts?.filter((p) => !p.over).map(part)}
      <path
        d={drawing.body}
        fill={drawing.paper ? PAPER : piece}
        vectorEffect="non-scaling-stroke"
      />
      {drawing.parts?.filter((p) => p.over).map(part)}
      {fine
        ? drawing.lines?.map((d) => (
            <path
              key={d}
              d={d}
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
          ))
        : null}
      {fine
        ? drawing.dots?.map(([x, y]) => (
            <circle
              key={`${x} ${y}`}
              cx={x}
              cy={y}
              r={1.4}
              fill={INK}
              stroke="none"
            />
          ))
        : null}
    </svg>
  );
}
