/**
 * The area of the trip a tap beside an open panel was meant for: Trip, Outfits
 * or Packing. Behind an open dialog nothing can be hit, so the first tap on
 * the menu only closed the panel, and it took a second one to go anywhere.
 * The link is found by where it is, to be pressed once the panel has closed.
 *
 * Not the area somebody is in. The panel lies on it, so closing is all there
 * is to do, and the page stays where it was.
 */
export function areaUnder({
  clientX: x,
  clientY: y,
}: {
  clientX: number;
  clientY: number;
}): HTMLElement | null {
  const links = document.querySelectorAll<HTMLElement>(
    "nav .area-link:not([aria-current])",
  );
  for (const link of links) {
    const box = link.getBoundingClientRect();
    const isHit =
      x >= box.left && x < box.right && y >= box.top && y < box.bottom;
    // While someone types the menu is hidden, and nobody can mean it.
    if (isHit && getComputedStyle(link).visibility === "visible") return link;
  }
  return null;
}
