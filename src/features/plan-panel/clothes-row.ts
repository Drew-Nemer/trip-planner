import { isToPack } from "@/features/packing/leg";

/** One row holds this many and stays easy to hit. */
const MOST = 6;

type Worn = { id: string } & Parameters<typeof isToPack>[0];

/**
 * The pieces that get a place in the row. With more than fits, what was still
 * to pack when the plan was opened comes first, so that it is seen, and the
 * last place says how many more there are.
 */
export function rowOf<Piece extends Worn>(
  pieces: Piece[],
  opened: Worn[],
): Piece[] {
  if (pieces.length <= MOST) return pieces;
  const wasSeenTo = new Set(
    opened.filter((piece) => !isToPack(piece)).map(({ id }) => id),
  );
  const place = ({ id }: Worn) => Number(wasSeenTo.has(id));
  return [...pieces].sort((a, b) => place(a) - place(b)).slice(0, MOST - 1);
}
