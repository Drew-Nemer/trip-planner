/**
 * The part of the page with this id. Pages you came from stay in the
 * document, hidden and with the same ids, so the browser's own way of finding
 * one can hand back a part nobody sees.
 */
export function shownPart(id: string): HTMLElement | undefined {
  return [...document.querySelectorAll<HTMLElement>(`#${CSS.escape(id)}`)].find(
    isShown,
  );
}

/** Whether the page is scrolled as far down as it goes. */
export function isAtEnd(): boolean {
  const { scrollHeight } = document.documentElement;
  return window.scrollY + window.innerHeight >= scrollHeight - 2;
}

/** Whether a part is on a page that is showing. */
export function isShown(part: Element): boolean {
  return part.getClientRects().length > 0;
}
