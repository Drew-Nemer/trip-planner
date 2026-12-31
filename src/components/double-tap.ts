/**
 * Whoever isn't sure that a tap has worked taps again. By then a panel or a
 * page has come up under the finger, and the second tap would press whatever
 * lies there now: "Outfit" on the plan that was just opened, or the plus under
 * the X that just closed it. So for a moment after something has opened or
 * closed, a tap on the same spot does nothing. Anywhere else it counts.
 */

/** How long after a panel has opened or closed. */
const SETTLES_MS = 600;
/** A page takes longer to come, so there it is counted from the last tap. */
const ARRIVES_MS = 1200;
/** How far apart two taps of one double tap are at the most, in pixels. */
const SAME_SPOT = 32;

let last: { x: number; y: number; at: number; page: string } | null = null;
let until = 0;

/** Something has just opened, closed or changed under the finger. */
export function settleTaps(lasts = SETTLES_MS) {
  until = Math.max(until, performance.now() + lasts);
}

/** After a panel was closed without a tap, the next tap is a new one. */
export function forgetTap() {
  last = null;
}

function look(event: MouseEvent) {
  // Pressed with the keyboard, or by the app itself.
  if (event.detail === 0) return;
  const { clientX: x, clientY: y } = event;
  const now = performance.now();
  const page = window.location.pathname;
  const isAgain =
    last !== null &&
    Math.hypot(x - last.x, y - last.y) <= SAME_SPOT &&
    (now < until || (page !== last.page && now - last.at < ARRIVES_MS));
  if (isAgain && last) {
    event.preventDefault();
    event.stopImmediatePropagation();
    // Three taps in a row are still the first one, meant three times.
    last = { ...last, at: now };
    settleTaps();
  } else if (event.type === "click") {
    last = { x, y, at: now, page };
  }
}

/** Once, before the page hears of any tap. */
export function watchTaps() {
  // The press as well as the click: it is what puts the cursor in a field.
  window.addEventListener("mousedown", look, true);
  window.addEventListener("click", look, true);
  document.addEventListener("close", () => settleTaps(), true);
}
