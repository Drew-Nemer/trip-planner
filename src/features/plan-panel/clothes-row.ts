/** One row holds this many and stays easy to hit. */
const MOST = 6;

type Worn = { id: string; packed: boolean };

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
  const wasPacked = new Set(
    opened.filter(({ packed }) => packed).map(({ id }) => id),
  );
  const place = ({ id }: Worn) => Number(wasPacked.has(id));
  return [...pieces].sort((a, b) => place(a) - place(b)).slice(0, MOST - 1);
}
