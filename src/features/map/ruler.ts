/** How wide words come out, before they stand anywhere. */
export type WidthOf = (text: string, weight: number) => number;

/** A name is set a little closer than its letters are made. */
const CLOSER = 0.02;

/**
 * Measures words in the page's own letters, at a size in rem. Names on the map
 * can stand close together only where it is known how long they are.
 */
export function ruler(rem: number): WidthOf | null {
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return null;
  const root = Number.parseFloat(
    getComputedStyle(document.documentElement).fontSize,
  );
  const size = rem * root;
  const { fontFamily } = getComputedStyle(document.body);
  return (text, weight) => {
    ctx.font = `${weight} ${size}px ${fontFamily}`;
    const closer = weight === 800 ? text.length * CLOSER * size : 0;
    return ctx.measureText(text).width - closer;
  };
}
