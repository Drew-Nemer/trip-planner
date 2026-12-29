"use client";

import { useSyncExternalStore } from "react";
import {
  fitIn,
  flightPath,
  middleOf,
  mostlyUnder,
  type Point,
  type Size,
} from "./flight-logic";
import type { Box } from "./logic";

/**
 * Pictures that fly from one place on the screen to another: a coat from its
 * hanger onto her, the old one back to its hanger, a scarf into the bag. It
 * is a copy that flies, on top of everything, so nothing on the page has to
 * move and a tap never has to wait. A piece that is sent somewhere else on
 * the way turns round where it is.
 *
 * The places are found by these attributes, each on the thing itself:
 *
 * - `data-hanger={id}` a piece's picture in the closet (`HangerItem` has it),
 * - `data-closet` what opens the closet, for when that hanger isn't there,
 * - `data-worn={id}` where a piece sits on her, with its drawing inside,
 * - `data-tile={id}` a piece's tile beside her,
 * - `data-bag` a bag things go into (`BagCount` has it).
 *
 * All of it is for show. Call these beside the change of state, never instead
 * of it. With reduced motion on they do nothing, and things change in place.
 */

type Flight = { copy: Element; stop: () => void };
type Picture = SVGElement | HTMLElement;

const flights = new Map<string, Flight>();

const NONE: ReadonlySet<string> = new Set();
let coming = NONE;
const listeners = new Set<() => void>();

function setComing(id: string, on: boolean) {
  if (coming.has(id) === on) return;
  const next = new Set(coming);
  if (on) next.add(id);
  else next.delete(id);
  coming = next;
  for (const tell of listeners) tell();
}

function subscribe(tell: () => void) {
  listeners.add(tell);
  return () => listeners.delete(tell);
}

/**
 * The pieces on their way onto her. She has them on already, so leave them
 * out of the drawing until they arrive; the copy in flight shows them.
 */
export function useFlying(): ReadonlySet<string> {
  return useSyncExternalStore(
    subscribe,
    () => coming,
    () => NONE,
  );
}

/** Whether the phone or computer asks for less motion. */
export const isCalm = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** For `scrollTo` and its kin: a glide, or straight there with less motion. */
export const glide = (): ScrollBehavior => (isCalm() ? "instant" : "smooth");

export function boxOf(element: Element): Box {
  const { left, top, right, bottom } = element.getBoundingClientRect();
  return { left, top, right, bottom };
}

/** The drawing in something, or the thing itself when it is one. */
export function pictureIn(element: Element | null): Picture | null {
  if (!element) return null;
  if (element.matches("svg, img")) return element as Picture;
  return element.querySelector<Picture>("svg, img");
}

/** Its width divided by its height, as it is drawn. */
export function aspectOf(picture: Element): number {
  if (picture instanceof SVGSVGElement) {
    const { width, height } = picture.viewBox.baseVal;
    if (width > 0 && height > 0) return width / height;
  }
  if (picture instanceof HTMLImageElement && picture.naturalHeight > 0) {
    return picture.naturalWidth / picture.naturalHeight;
  }
  const { width, height } = picture.getBoundingClientRect();
  return width / height;
}

/** The first of these that has a place on the screen. */
function shown(selector: string): Element | null {
  for (const element of document.querySelectorAll(selector)) {
    const { width, height } = element.getBoundingClientRect();
    if (width > 0 && height > 0) return element;
  }
  return null;
}

const marked = (kind: string, id: string) =>
  shown(`[data-${kind}="${CSS.escape(id)}"]`);

// ── What was let go of ────────────────────────────────────────────────────

let letGo: { id: string; box: Box; landed: boolean; at: number } | null = null;

/**
 * Where the hand let go of a piece, for it to fly on from there, and whether
 * it has landed on its place already.
 */
export function leftAt(id: string, box: Box, landed: boolean) {
  letGo = { id, box, landed, at: performance.now() };
}

const justLetGo = (id: string) =>
  letGo?.id === id && performance.now() - letGo.at < 300 ? letGo : null;

/** Where a piece is on its way: in flight, or just let go by the hand. */
function onItsWay(id: string): Box | null {
  const flight = flights.get(id);
  return flight ? boxOf(flight.copy) : (justLetGo(id)?.box ?? null);
}

// ── Flying ────────────────────────────────────────────────────────────────

/**
 * Puts a copy on the page and keeps track of it. A piece has one flight at a
 * time: a new one takes the place of the one before.
 */
function setOff(
  id: string,
  copy: Element,
  arrives: boolean,
  cancel: () => void,
): Flight {
  const flight: Flight = {
    copy,
    stop() {
      cancel();
      flight.copy.remove();
      if (flights.get(id) !== flight) return;
      flights.delete(id);
      setComing(id, false);
    },
  };
  const before = flights.get(id);
  flights.set(id, flight);
  setComing(id, arrives);
  before?.stop();
  document.body.append(copy);
  return flight;
}

/** The picture again, laid where it should be, for the hand and eye only. */
function copyOf(picture: Picture, middle: Point, size: Size): Picture {
  const copy = picture.cloneNode(true) as Picture;
  copy.setAttribute("aria-hidden", "true");
  copy.removeAttribute("id");
  lay(copy, middle, size);
  return copy;
}

/** Ends a flight at once, for a piece that is picked up on the way. */
export function endFlight(id: string) {
  flights.get(id)?.stop();
}

function lay(copy: Picture, middle: Point, { width, height }: Size) {
  Object.assign(copy.style, {
    position: "fixed",
    left: `${middle.x - width / 2}px`,
    top: `${middle.y - height / 2}px`,
    width: `${width}px`,
    height: `${height}px`,
    maxWidth: "none",
    maxHeight: "none",
    margin: "0",
    // Under what is in the hand, over everything else.
    zIndex: "55",
    pointerEvents: "none",
  });
}

type Place = {
  box: Box;
  /** The piece is drawn there already, so its copy fades out over it. */
  fades?: boolean;
  /** How it is drawn there, when that is not how it is drawn here. */
  picture?: Picture | null;
};

type Way = {
  /**
   * Where it goes. Asked again every frame, with how many have passed, until
   * the page has drawn the place and this answers.
   */
  to: (frames: number) => Place | null;
  /** It is on its way onto her: `useFlying` names it until it is there. */
  arrives?: boolean;
  ms: number;
  lift?: number;
  toScale?: number;
  wait?: number;
  after?: () => void;
};

/** How many frames to wait for the page to draw where something goes. */
const PATIENCE = 12;

function launch(
  id: string,
  picture: Picture,
  from: Box,
  { to, arrives = false, ms, lift, toScale, wait = 0, after }: Way,
) {
  let aspect = aspectOf(picture);
  let start = fitIn(from, aspect);
  let copy = copyOf(picture, middleOf(from), start);
  let frame = 0;
  let frames = 0;
  let animation: Animation | undefined;
  const flight = setOff(id, copy, arrives, () => {
    cancelAnimationFrame(frame);
    animation?.cancel();
  });

  const begin = () => {
    const place = to(frames);
    if (!place) {
      frames += 1;
      if (frames > PATIENCE) flight.stop();
      else frame = requestAnimationFrame(begin);
      return;
    }
    if (place.fades) setComing(id, false);
    if (place.picture) {
      aspect = aspectOf(place.picture);
      start = fitIn(from, aspect);
      const before = copy;
      copy = copyOf(place.picture, middleOf(from), start);
      before.replaceWith(copy);
      flight.copy = copy;
    }
    const size = fitIn(place.box, aspect);
    // Laid out at the size it ends with, so the drawing arrives sharp.
    lay(copy, middleOf(place.box), size);
    const path = flightPath(
      middleOf(from),
      middleOf(place.box),
      start.width / size.width,
      { lift, toScale },
    );
    animation = copy.animate(
      path.map(({ offset, x, y, scale, turn }) => ({
        offset,
        transform: `translate(${x}px, ${y}px) rotate(${turn}deg) scale(${scale})`,
        opacity: place.fades ? Math.min(1, (1 - offset) * 4) : 1,
      })),
      { duration: ms, delay: wait, fill: "both" },
    );
    animation.onfinish = () => {
      flight.stop();
      after?.();
    };
  };
  frame = requestAnimationFrame(begin);
}

/** One small swing on the hook, for a piece that has just been hung up. */
export function sway(element: Element | null) {
  if (!element || isCalm()) return;
  const transformOrigin = "50% 0";
  element.animate(
    [0, 6, -4, 1.5, 0].map((angle) => ({
      rotate: `${angle}deg`,
      transformOrigin,
    })),
    { duration: 380, easing: "ease-out" },
  );
}

/**
 * A bag that something has just dropped into gives, and stands up again. One
 * with things lying in its picture marks both together with `data-gives`.
 */
export function bagGives(bag: Element | null) {
  if (!bag || isCalm()) return;
  const transformOrigin = "50% 100%";
  const whole = bag.matches("[data-gives]")
    ? bag
    : bag.querySelector("[data-gives]");
  (whole ?? pictureIn(bag) ?? bag).animate(
    ["1 1", "1.08 0.9", "0.97 1.06", "1 1"].map((scale) => ({
      scale,
      transformOrigin,
    })),
    { duration: 320, easing: "ease-out" },
  );
}

/**
 * A tapped piece leaves its hanger and lands on her. Call it whenever a piece
 * goes on: one that was dragged there has landed already, so for that it does
 * nothing. Pass `from` when it comes from somewhere else, such as the button
 * that added it.
 */
export function flyOn(id: string, from?: Element) {
  if (isCalm() || justLetGo(id)?.landed) return;
  const hanger = marked("hanger", id);
  const start = from ?? hanger ?? shown("[data-closet]");
  const place = onItsWay(id) ?? (start && boxOf(start));
  const picture = pictureIn(hanger) ?? pictureIn(start);
  if (!place || !picture) return;
  launch(id, picture, place, {
    arrives: true,
    ms: 260,
    lift: 16,
    to: () => {
      const spot = marked("worn", id);
      if (!spot) return null;
      const box = boxOf(spot);
      return {
        box,
        // Under a coat it is there at once, and the copy goes in behind it.
        fades: mostlyUnder(box, lyingOver(spot)),
        picture: pictureIn(spot),
      };
    },
  });
}

/**
 * A piece that comes off flies back to its hanger, from where it was let go
 * or else from her. When its part of the closet isn't open it goes to the
 * closet's button instead. Call it before the piece comes off.
 */
export function flyHome(id: string) {
  if (isCalm()) return;
  const worn = marked("worn", id);
  const from = onItsWay(id) ?? (worn && boxOf(worn));
  // As she wears it, so that nothing changes at the moment it comes off.
  const picture = pictureIn(worn) ?? pictureIn(marked("hanger", id));
  if (!from || !picture) return;
  launch(id, picture, from, {
    ms: 320,
    to: (frames) => {
      const hanger = marked("hanger", id);
      if (!hanger) {
        // The closet may be turning to this piece's part: give it a moment.
        const closet = frames < 6 ? null : shown("[data-closet]");
        if (!closet) return null;
        const { x, y } = middleOf(boxOf(closet));
        return {
          box: { left: x - 12, right: x + 12, top: y - 12, bottom: y + 12 },
          fades: true,
        };
      }
      const box = boxOf(pictureIn(hanger) ?? hanger);
      const row = hanger.closest("fieldset, [data-rail]");
      if (!row) return { box };
      // Scrolled out of sight: it leaves by the edge its hanger is behind.
      const { left, right } = boxOf(row);
      const { x } = middleOf(box);
      const by = Math.min(Math.max(x, left), right) - x;
      return {
        box: { ...box, left: box.left + by, right: box.right + by },
        fades: by !== 0,
      };
    },
    after: () => sway(pictureIn(marked("hanger", id))),
  });
}

/** The bag nearest to something, among those on the screen. */
function nearestBag(to: Box): Element | null {
  const { x, y } = middleOf(to);
  const far = (bag: Element) => {
    const middle = middleOf(boxOf(bag));
    return Math.hypot(middle.x - x, middle.y - y);
  };
  return (
    [...document.querySelectorAll("[data-bag]")]
      .filter((bag) => bag.getBoundingClientRect().width > 0)
      .sort((a, b) => far(a) - far(b))[0] ?? null
  );
}

/** Where things go in and come out: the upper part of the bag. */
function mouthOf(bag: Element): Box {
  const { left, top, right, bottom } = boxOf(pictureIn(bag) ?? bag);
  const across = (right - left) / 4;
  const down = (bottom - top) / 4;
  return {
    left: left + across,
    right: right - across,
    top: top + down,
    bottom: bottom - down,
  };
}

const pieceShown = (id: string) =>
  marked("tile", id) ?? marked("hanger", id) ?? marked("worn", id);

/**
 * Packed pieces drop into the nearest bag, one after another, and the bag
 * gives a little. The pieces themselves stay where they are.
 */
export function flyIntoBag(ids: string | readonly string[]) {
  if (isCalm()) return;
  [ids].flat().forEach((id, place) => {
    const piece = pieceShown(id);
    const picture = pictureIn(piece);
    const bag = picture && nearestBag(boxOf(picture));
    if (!picture || !bag) return;
    launch(`bag:${id}`, picture, boxOf(picture), {
      ms: 340,
      lift: 40,
      toScale: 0.45,
      // A whole look goes in as a quick row, not one by one for seconds.
      wait: Math.min(place, 5) * 40,
      to: () => ({ box: mouthOf(bag), fades: true }),
      after: () => bagGives(bag),
    });
  });
}

/** The other way: a piece comes out of the bag, back to its picture. */
export function flyOutOfBag(id: string) {
  if (isCalm()) return;
  const piece = pieceShown(id);
  const picture = pictureIn(piece);
  const bag = picture && nearestBag(boxOf(picture));
  if (!picture || !bag) return;
  bagGives(bag);
  launch(`bag:${id}`, picture, mouthOf(bag), {
    ms: 300,
    lift: 40,
    to: () => ({ box: boxOf(picture) }),
  });
}

/** What lies over a piece on her, which is what comes after it on the page. */
const lyingOver = (piece: Element, leaving: readonly string[] = []) =>
  [...document.querySelectorAll<HTMLElement>("[data-worn]")]
    .filter(
      (other) =>
        !leaving.includes(other.dataset.worn ?? "") &&
        piece.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING,
    )
    .map(boxOf);

/**
 * From one choice of a look to another: what only the old one has slides off
 * her to one side, what only the new one has slides on from the other, and
 * everything both have stays put. Call it just before the choice changes.
 * `toward` is the side the new choice comes from: 1 for the right, -1 for
 * the left.
 */
export function slideAcross({
  off,
  on,
  toward,
}: {
  off: readonly string[];
  on: readonly string[];
  toward: 1 | -1;
}) {
  if (isCalm()) return;
  const far = 34 * toward;
  for (const id of off) {
    const worn = marked("worn", id);
    const picture = pictureIn(worn);
    if (!worn || !picture || mostlyUnder(boxOf(worn), lyingOver(worn, off))) {
      endFlight(id);
      continue;
    }
    slide(id, picture, boxOf(worn), [0, -far], [1, 0]);
  }
  for (const id of on) {
    setComing(id, true);
    let frames = 0;
    const begin = () => {
      const worn = marked("worn", id);
      const picture = pictureIn(worn);
      if (!worn || !picture) {
        frames += 1;
        if (frames > PATIENCE) setComing(id, false);
        else requestAnimationFrame(begin);
        return;
      }
      if (mostlyUnder(boxOf(worn), lyingOver(worn, on))) setComing(id, false);
      else slide(id, picture, boxOf(worn), [far, 0], [0, 1], true);
    };
    requestAnimationFrame(begin);
  }
}

function slide(
  id: string,
  picture: Picture,
  at: Box,
  across: [number, number],
  opacity: [number, number],
  arrives = false,
) {
  const copy = copyOf(picture, middleOf(at), fitIn(at, aspectOf(picture)));
  const animation = copy.animate(
    across.map((x, step) => ({
      transform: `translateX(${x}px)`,
      opacity: opacity[step],
    })),
    { duration: 220, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", fill: "both" },
  );
  animation.onfinish = setOff(id, copy, arrives, () => animation.cancel()).stop;
}
