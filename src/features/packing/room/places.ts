/** How many lie side by side on a phone, and where there is more room. */
const ROW = 4;
const WIDE_ROW = 8;

/**
 * How many the tray has room for before it grows by a row. On a phone piles
 * lie in one row, and things in two, which are swiped once they are full.
 */
const roomFor = (count: number, arePiles: boolean) =>
  !arePiles && count <= ROW
    ? ROW
    : Math.max(1, Math.ceil(count / WIDE_ROW)) * WIDE_ROW;

/**
 * The places in the tray. What came comes after what lay there, unless that
 * takes another row: the tray would push down the next thing to tap.
 */
export const placesIn = (
  laid: string[],
  came: string[],
  arePiles: boolean,
): string[] => [
  ...laid,
  ...came.slice(0, roomFor(laid.length, arePiles) - laid.length),
];
