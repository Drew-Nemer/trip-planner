import { iconFor, SLOT_ICONS } from "@/components/icons";
import { PiecePicture } from "../croquis/piece-picture";
import type { WornPiece } from "../outfit-figure";

/** What is still to pack, as itself. With more than one, how many as well. */
export function ToPack({
  pieces,
  size,
  className,
  countClassName,
}: {
  /** Only those that are not in a bag yet. */
  pieces: WornPiece[];
  /** Of the piece's picture, in pixels. */
  size: number;
  className: string;
  countClassName: string;
}) {
  const [first] = pieces;
  if (!first) return null;
  const Icon = iconFor(first.name, SLOT_ICONS[first.slot]);
  return (
    <span className={className} aria-hidden>
      <PiecePicture
        name={first.name}
        slot={first.slot}
        changes={first.look}
        size={size}
        fallback={<Icon className="size-6" />}
      />
      {pieces.length > 1 && (
        <span className={countClassName}>{pieces.length}</span>
      )}
    </span>
  );
}
