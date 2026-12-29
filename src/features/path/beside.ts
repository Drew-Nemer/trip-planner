/** What stands along a row of the road: from where to where, across. */
export type Block = { row: number; from: number; to: number };

/**
 * Where people stand at something: beside it, so that they are never in front
 * of its picture. Each goes to the side with the most room left. Where there
 * is too little, they stand in the middle of what there is.
 */
export function besideOf(
  block: Block,
  all: Block[],
  { count, wide, edge }: { count: number; wide: number; edge: number },
): number[] {
  const middle = (one: Block) => (one.from + one.to) / 2;
  const row = all.filter((one) => one !== block && one.row === block.row);
  const left = Math.max(
    -edge,
    ...row.filter((one) => middle(one) < middle(block)).map(({ to }) => to),
  );
  const right = Math.min(
    edge,
    ...row.filter((one) => middle(one) > middle(block)).map(({ from }) => from),
  );
  const sides = [
    { from: block.from, way: -1, room: block.from - left },
    { from: block.to, way: 1, room: right - block.to },
  ];
  return Array.from({ length: count }, () => {
    const side = sides[1].room > sides[0].room ? sides[1] : sides[0];
    const taken = Math.max(wide * 0.4, Math.min(wide, side.room));
    const x = side.from + (side.way * taken) / 2;
    side.from += side.way * taken;
    side.room -= taken;
    return x;
  });
}
