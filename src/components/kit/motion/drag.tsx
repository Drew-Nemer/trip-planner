"use client";

import {
  type ComponentProps,
  createContext,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
  type TouchEvent,
  use,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import {
  flungAway,
  hangsStill,
  landOn,
  middleOf,
  STILL,
  type Swing,
  swingOn,
  tugged,
} from "./flight-logic";
import {
  aspectOf,
  bagGives,
  boxOf,
  endFlight,
  isCalm,
  leftAt,
  pictureIn,
  sway,
} from "./flights";
import {
  type Box,
  edgePush,
  HOLD_MS,
  HOLD_SLOP,
  hasGone,
  landsOn,
  type PullAxis,
  pullDecision,
} from "./logic";
import styles from "./motion.module.css";

type Carried = {
  id: string;
  type?: string;
  node: ReactNode;
  className?: string;
  hangs: boolean;
  /** It is held fast where it is: it gives a little and goes back. */
  fast: boolean;
  width: number;
  height: number;
};
type Target = {
  element: HTMLElement;
  accepts?: string[];
  /** How many pixels around it still count as on it. */
  near?: number;
  /** A short slide toward it counts as letting go on it. */
  draws?: boolean;
};
type Point = { x: number; y: number };

/** What is in the hand, and everything about how it moves. */
type Hand = {
  piece: Carried;
  /** What it was lifted off, for a hanger to swing when it is back. */
  source: HTMLElement;
  /** Where the copy started, and where the finger took hold of it. */
  home: Point;
  press: Point;
  at: Point;
  /** Whether it has been carried anywhere, or only held. */
  gone: boolean;
  /** How fast the finger goes, in pixels a millisecond, and when it told. */
  speed: Point;
  told: number;
  swing: Swing;
  swung: number;
  /** The drawing's place inside the copy, and its shape. */
  drawing: Box | null;
  aspect: number;
  boxes: { id: string; box: Box; draws?: boolean }[];
  over: string | null;
  /** The target it has grown to its real size over. */
  grown: string | null;
  frame: number;
  returning: boolean;
  /** Finishes a landing that is under way. */
  land: (() => void) | null;
  edges: { x: boolean; y: boolean };
  /** Where the page's upper edge was when it began to scroll up, else 0. */
  head: number;
};

/** How long a piece takes to glide onto its place, in milliseconds. */
const LANDING = 200;
/** How long a finger's speed still counts after it last moved. */
const FADES = 40;

/** The finger's speed now: a finger at rest has stopped telling. */
function speedOf(now: Hand, time: number): Point {
  const left = Math.exp(-Math.max(time - now.told, 0) / FADES);
  return { x: now.speed.x * left, y: now.speed.y * left };
}

/** The finger's place on the copy, which it grows and tilts about. */
const heldAt = (now: Hand): Point => ({
  x: now.press.x - now.home.x,
  y: now.press.y - now.home.y,
});

/** How the copy lies exactly on the `DropSpot` of what it is over, if any. */
function ontoSpot(now: Hand, target: HTMLElement | undefined) {
  const spot = target?.querySelector("[data-spot]");
  if (!spot || !now.drawing) return null;
  const box = boxOf(spot);
  if (box.right <= box.left) return null;
  return { box, ...landOn(box, now.drawing, heldAt(now), now.aspect) };
}

/** What it would land on here: nothing while it is back where it was. */
function below(now: Hand, reach: number) {
  // Its own place moves when the page scrolls under the hand.
  const { left, top } = boxOf(now.source);
  const from = {
    x: now.press.x + left - now.home.x,
    y: now.press.y + top - now.home.y,
  };
  return hasGone(from, now.at)
    ? landsOn(now.boxes, now.press, now.at, reach)
    : null;
}

type Area = {
  carrying: Carried | null;
  over: string | null;
  addTarget: (id: string, target: Target) => () => void;
  lift: (
    piece: Carried,
    home: Point,
    press: Point,
    source: HTMLElement,
  ) => void;
  moveTo: (x: number, y: number) => void;
  /** Lets go of it. Says whether it had been carried anywhere at all. */
  release: (x: number, y: number) => boolean;
  abandon: () => void;
};

const sizeOf = (box: Box) => (box.right - box.left) * (box.bottom - box.top);

/** How near an edge, in pixels, a carried piece makes things scroll. */
const SCROLL_ZONE = 48;

/**
 * How far down the page is covered at its head. A sticky row marked with
 * `data-head` stays there under the title bar: until it does, its `top` says
 * where that ends, and from then on the row covers the page as well.
 */
function headOf(area: Element | null): number {
  const row = area?.querySelector("[data-head]");
  if (!row) return 0;
  const stays = Number.parseFloat(getComputedStyle(row).top) || 0;
  const { top, bottom } = boxOf(row);
  return top > stays + 1 ? stays : bottom;
}

/** The nearest thing around a point on screen that scrolls sideways. */
function sidewaysAt(at: Point): HTMLElement | null {
  let element = document.elementFromPoint(at.x, at.y)?.parentElement ?? null;
  // Over the head of the page a piece is on its way up, not to a name there.
  if (element?.closest("[data-head]")) return null;
  while (element && element !== document.body) {
    if (
      element.scrollWidth > element.clientWidth + 1 &&
      /auto|scroll/.test(getComputedStyle(element).overflowX)
    ) {
      return element;
    }
    element = element.parentElement;
  }
  return null;
}

const AreaContext = createContext<Area | null>(null);

const fits = (accepts: string[] | undefined, piece: Carried) =>
  !piece.fast &&
  (!accepts || (piece.type !== undefined && accepts.includes(piece.type)));

/** How far a piece held here moves the page, and the sideways row it is on. */
function pushAt(at: Point, head: number) {
  const row = sidewaysAt(at);
  const box = row?.getBoundingClientRect();
  return {
    row,
    down: edgePush(at.y, head, window.innerHeight, SCROLL_ZONE),
    along: box
      ? edgePush(
          at.x,
          Math.max(0, box.left),
          Math.min(window.innerWidth, box.right),
          SCROLL_ZONE,
        )
      : 0,
  };
}

/**
 * A piece held near an edge brings along what is past it: the page up and
 * down, and a sideways row of days left and right. An edge only counts once
 * the piece has been away from it, so lifting something out of a tray at the
 * bottom of the screen does not scroll at once. The page's upper edge is where
 * it comes out from under its `head`. On the way up that row lets go of it, and
 * the edge stays where it was, or the page would stop just short of its top.
 * Says whether anything moved.
 */
function scrollAlong(
  now: { at: Point; edges: { x: boolean; y: boolean }; head: number },
  covered: number,
): boolean {
  const head = Math.max(now.head, covered);
  const { row, down, along } = pushAt(now.at, head);
  now.head = down < 0 ? head : 0;
  if (down === 0) now.edges.y = true;
  if (along === 0) now.edges.x = true;
  const before = { x: row?.scrollLeft, y: window.scrollY };
  // At once, even where the page asks for smooth scrolling.
  if (now.edges.y && down !== 0) {
    window.scrollBy({ top: down, behavior: "instant" });
  }
  if (now.edges.x && along !== 0) {
    row?.scrollBy({ left: along, behavior: "instant" });
  }
  return before.y !== window.scrollY || before.x !== row?.scrollLeft;
}

/**
 * Everything inside can be picked up and dropped: `DragPiece`s are what you
 * carry, `DropTarget`s (the figure, the bag, a pin on the board) are where
 * they can go. A piece in the hand tilts, casts a shadow and follows the
 * finger exactly; where it came from shows a dashed outline, and so does
 * every place it can go. Let go over one and `onDrop` is called. Let go
 * anywhere else, back where it was, or press Escape, and it returns to its
 * place. Held near an edge, it scrolls the page, or a sideways row, to places
 * out of sight.
 *
 * Over a target with a `DropSpot` in it, the piece grows to the size it has
 * there. Let go, and it glides onto the spot before `onDrop` is called, a
 * fifth of a second later, or at once when something else is touched first.
 * Over a target that `takes="in"`, such as a bag, it drops in.
 *
 * Dragging is never the only way. Each piece has `onActivate` for a tap or
 * the keyboard, and every drop should have a button that does the same.
 * `onDrop` only reports what happened: the screen changes its own state and
 * offers Undo.
 */
export function DragArea({
  onDrop,
  reach = 0,
  children,
  className,
  ...rest
}: {
  onDrop: (pieceId: string, targetId: string) => void;
  /** How close, in pixels, counts as "on" a target. For small targets. */
  reach?: number;
} & Omit<ComponentProps<"div">, "onDrop">) {
  const [carrying, setCarrying] = useState<Carried | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const targets = useRef(new Map<string, Target>());
  const page = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const hand = useRef<Hand | null>(null);
  const dropped = useRef(onDrop);
  useEffect(() => {
    dropped.current = onDrop;
  }, [onDrop]);

  const measure = useCallback(() => {
    const now = hand.current;
    if (!now) return;
    now.boxes = [...targets.current]
      .filter(([, target]) => fits(target.accepts, now.piece))
      .map(([id, { element, near = 0, draws }]) => {
        const { left, top, right, bottom } = boxOf(element);
        return {
          id,
          draws,
          box: {
            left: left - near,
            top: top - near,
            right: right + near,
            bottom: bottom + near,
          },
        };
      })
      // A row inside a day wins over the day around it.
      .sort((a, b) => sizeOf(a.box) - sizeOf(b.box));
  }, []);

  /** Puts the copy where the finger is, or back where the piece came from. */
  const place = useCallback(() => {
    const now = hand.current;
    const element = copy.current;
    if (!now || !element) return;
    const dx = now.at.x - now.press.x;
    const dy = now.at.y - now.press.y;
    const by = now.returning
      ? { x: 0, y: 0 }
      : now.piece.fast
        ? tugged(dx, dy)
        : { x: dx, y: dy };
    element.style.setProperty("--x", `${now.home.x + by.x}px`);
    element.style.setProperty("--y", `${now.home.y + by.y}px`);
  }, []);

  const end = useCallback(() => {
    if (hand.current?.frame) cancelAnimationFrame(hand.current.frame);
    hand.current = null;
    setCarrying(null);
    setOver(null);
  }, []);

  const abandon = useCallback(() => {
    const now = hand.current;
    if (!now || now.returning || now.land) return;
    now.returning = true;
    now.over = null;
    setOver(null);
    const element = copy.current;
    element?.setAttribute("data-returning", "");
    element?.style.setProperty("--grow", "1");
    element?.style.setProperty("--swing", "0deg");
    place();
    window.setTimeout(() => {
      if (hand.current !== now) return;
      end();
      // Back on its hanger, which swings from the weight.
      if (now.piece.hangs && !now.piece.fast) {
        requestAnimationFrame(() => sway(pictureIn(now.source)));
      }
    }, 240);
  }, [end, place]);

  /** Let go over a target: onto its spot, into it, or simply dropped. */
  const drop = useCallback(
    (targetId: string) => {
      const now = hand.current;
      const element = copy.current;
      if (!now) return;
      const target = targets.current.get(targetId)?.element;
      const finish = () => {
        window.clearTimeout(timer);
        if (hand.current !== now) return;
        const picture = element && pictureIn(element);
        if (element && picture) {
          leftAt(now.piece.id, boxOf(picture), Boolean(now.land));
          if (now.land && !bag) linger(element);
        }
        end();
        dropped.current(now.piece.id, targetId);
        if (bag) bagGives(bag);
      };
      let timer = 0;
      const speed = speedOf(now, performance.now());
      const onto = isCalm() ? null : ontoSpot(now, target);
      const bag =
        !isCalm() && target?.dataset.takes === "in"
          ? (target.querySelector("[data-bag]") ?? target)
          : null;
      const held = heldAt(now);
      const way =
        onto && !flungAway(now.at, middleOf(onto.box), speed)
          ? onto
          : bag && {
              x: middleOf(boxOf(bag)).x - held.x,
              y: middleOf(boxOf(bag)).y - held.y,
              scale: 0.2,
            };
      if (!element || !way) return finish();
      cancelAnimationFrame(now.frame);
      now.land = finish;
      element.setAttribute("data-landing", bag ? "in" : "on");
      element.style.setProperty("--x", `${way.x}px`);
      element.style.setProperty("--y", `${way.y}px`);
      element.style.setProperty("--grow", `${way.scale}`);
      element.style.setProperty("--swing", "0deg");
      timer = window.setTimeout(finish, LANDING);
    },
    [end],
  );

  const area = useMemo<Area>(
    () => ({
      carrying,
      over,
      addTarget(id, target) {
        targets.current.set(id, target);
        // A place that turns up while something is in the hand counts too.
        measure();
        return () => {
          if (targets.current.get(id) === target) targets.current.delete(id);
        };
      },
      lift(piece, home, press, source) {
        hand.current?.land?.();
        endFlight(piece.id);
        const time = performance.now();
        // Taken from the middle of the page it is away from the edges already:
        // a quick hand may be at one before the first frame is drawn.
        const { down, along } = pushAt(press, headOf(page.current));
        hand.current = {
          piece,
          source,
          home,
          press,
          at: press,
          gone: false,
          speed: { x: 0, y: 0 },
          told: time,
          swing: STILL,
          swung: time,
          drawing: null,
          aspect: 1,
          boxes: [],
          over: null,
          grown: null,
          frame: 0,
          returning: false,
          land: null,
          edges: { x: along === 0, y: down === 0 },
          head: 0,
        };
        measure();
        setCarrying(piece);
      },
      moveTo(x, y) {
        const now = hand.current;
        if (!now || now.returning || now.land) return;
        const time = performance.now();
        const ms = Math.max(time - now.told, 1);
        const before = speedOf(now, time);
        const news = 1 - Math.exp(-ms / FADES);
        now.speed = {
          x: before.x + ((x - now.at.x) / ms) * news,
          y: before.y + ((y - now.at.y) / ms) * news,
        };
        now.told = time;
        now.at = { x, y };
        now.gone ||= hasGone(now.press, now.at);
        if (now.frame) return;
        // One update a frame, however often the finger reports in.
        const follow = (time: number) => {
          now.frame = 0;
          if (hand.current !== now || now.returning || now.land) return;
          place();
          if (now.piece.fast) return;
          const id = below(now, reach)?.id ?? null;
          if (id !== now.over) {
            now.over = id;
            setOver(id);
          }
          grow(now, copy.current, id && targets.current.get(id)?.element);
          const scrolled = scrollAlong(now, headOf(page.current));
          if (scrolled) measure();
          const swinging = swingAlong(now, copy.current, time);
          if (scrolled || swinging) now.frame = requestAnimationFrame(follow);
        };
        now.frame = requestAnimationFrame(follow);
      },
      release(x, y) {
        const now = hand.current;
        if (!now || now.returning || now.land) return true;
        now.at = { x, y };
        const target = below(now, reach);
        if (target) drop(target.id);
        else abandon();
        return now.gone || hasGone(now.press, now.at);
      },
      abandon,
    }),
    [carrying, over, measure, place, drop, abandon, reach],
  );

  // The copy appears exactly over the piece it was lifted from.
  useLayoutEffect(() => {
    const now = hand.current;
    const element = copy.current;
    if (!carrying || !now || !element) return;
    const held = heldAt(now);
    element.style.setProperty("--held", `${held.x}px ${held.y}px`);
    place();
    const picture = pictureIn(element);
    if (!picture) return;
    now.aspect = aspectOf(picture);
    const { left, top } = boxOf(element);
    const drawing = boxOf(picture);
    now.drawing = {
      left: drawing.left - left,
      right: drawing.right - left,
      top: drawing.top - top,
      bottom: drawing.bottom - top,
    };
  }, [carrying, place]);

  useEffect(() => {
    if (!carrying) return;
    const onKey = (event: KeyboardEvent) => {
      hand.current?.land?.();
      if (event.key === "Escape") abandon();
    };
    // Whatever is touched next comes after this piece has landed, not before.
    const onNext = () => hand.current?.land?.();
    const selectable = document.body.style.userSelect;
    document.body.style.userSelect = "none";
    window.addEventListener("keydown", onKey, { capture: true });
    window.addEventListener("pointerdown", onNext, { capture: true });
    // Targets move when the page scrolls under a piece held still.
    window.addEventListener("scroll", measure, {
      capture: true,
      passive: true,
    });
    return () => {
      document.body.style.userSelect = selectable;
      window.removeEventListener("keydown", onKey, { capture: true });
      window.removeEventListener("pointerdown", onNext, { capture: true });
      window.removeEventListener("scroll", measure, { capture: true });
    };
  }, [carrying, abandon, measure]);

  // The screen is left while a piece is landing: it was let go, so it counts.
  useEffect(() => () => hand.current?.land?.(), []);

  // While a piece is in the hand the page must not scroll under the finger.
  // iPhones only honour this from a listener that was there before the touch
  // began, so it is always on and does nothing until something is carried.
  useEffect(() => {
    const hold = (event: globalThis.TouchEvent) => {
      if (hand.current && event.cancelable) event.preventDefault();
    };
    document.addEventListener("touchmove", hold, { passive: false });
    return () => document.removeEventListener("touchmove", hold);
  }, []);

  return (
    <AreaContext value={area}>
      <div
        {...rest}
        ref={page}
        className={cn(styles.dragArea, className)}
        data-carrying={carrying ? "" : undefined}
      >
        {children}
      </div>
      {carrying &&
        createPortal(
          <div
            ref={copy}
            aria-hidden="true"
            className={cn(styles.inHand, carrying.className)}
            data-in-hand=""
            data-hangs={carrying.hangs ? "" : undefined}
            // Here and not in the style sheet, so that the look the piece
            // brings along, with a place of its own, can't move it.
            style={{
              position: "fixed",
              inset: "0 auto auto 0",
              margin: 0,
              width: carrying.width,
              height: carrying.height,
            }}
          >
            {carrying.hangs ? (
              <div className={styles.hanging}>{carrying.node}</div>
            ) : (
              carrying.node
            )}
          </div>,
          document.body,
        )}
    </AreaContext>
  );
}

/**
 * Over a place with a `DropSpot`, a piece shows itself at the size it has
 * there; away from it, it is as small as it was.
 */
function grow(
  now: Hand,
  element: HTMLElement | null,
  target: HTMLElement | null | undefined | "",
) {
  if (!element || now.grown === now.over) return;
  const onto = target ? ontoSpot(now, target) : null;
  // The spot may not be drawn yet; the next move asks again.
  if (now.over && !onto && now.grown === null) return;
  now.grown = onto ? now.over : null;
  element.style.setProperty("--grow", `${onto?.scale ?? 1}`);
}

/** Lets a piece on a hook swing with the hand. Says whether it still does. */
function swingAlong(
  now: Hand,
  element: HTMLElement | null,
  time: number,
): boolean {
  if (!element || !now.piece.hangs || isCalm()) return false;
  const across = speedOf(now, time).x;
  now.swing = swingOn(now.swing, across, Math.max(time - now.swung, 0));
  now.swung = time;
  const still = Math.abs(across) < 0.02 && hangsStill(now.swing);
  if (still) now.swing = STILL;
  element.style.setProperty("--swing", `${now.swing.angle.toFixed(2)}deg`);
  return !still;
}

/**
 * Leaves the copy lying where it landed for a moment and lets it fade, so
 * there is no gap before the screen has drawn the piece in its new place.
 */
function linger(element: HTMLElement) {
  const left = element.cloneNode(true) as HTMLElement;
  left.setAttribute("data-landing", "done");
  document.body.append(left);
  const fade = left.animate(
    { opacity: [1, 1, 0] },
    { duration: 160, easing: "linear" },
  );
  fade.onfinish = () => left.remove();
  fade.oncancel = () => left.remove();
}

type Pull = {
  id: string;
  /** A kind, for targets that only take some pieces: "top", "shoes". */
  type?: string;
  /** Which way the row it sits in scrolls. "none" when nothing scrolls. */
  axis?: PullAxis;
  lift?: "pull" | "hold";
  /** `false` keeps it what it is: it can be tapped but not carried. */
  movable?: boolean;
  /** For clothes: it hangs from its top and swings as the hand moves. */
  hangs?: boolean;
  /**
   * It is held fast, as on a look that is locked: pulled at, it gives a
   * little and goes back, and `onTug` is called for the screen to say why.
   */
  onTug?: () => void;
};

/**
 * Makes any element something you can pick up, for the few that cannot be a
 * `DragPiece` because they already are something else, such as a radio button
 * on the rail of hangers. Spread `pull` on the element. `whole` is what the
 * hand lifts, `face` what it carries, and `carried` is true while it does.
 *
 * A tap or a key still does what the element does by itself, and so does a
 * finger that held it and went nowhere. Only the click that ends a drag is
 * taken away.
 */
export function useDragPiece({
  id,
  type,
  axis = "x",
  lift = "pull",
  movable = true,
  hangs = false,
  onTug,
  whole,
  face,
  faceClass,
}: Pull & {
  whole?: RefObject<HTMLElement | null>;
  face: ReactNode;
  faceClass?: string;
}) {
  const area = use(AreaContext);
  const press = useRef<{
    holder: HTMLElement;
    pointer: number;
    x: number;
    y: number;
    finger: boolean;
    /** What the finger came down on, inside what can be picked up. */
    on: EventTarget;
    lifted: boolean;
    timer?: number;
  } | null>(null);
  const skipClick = useRef(false);
  /** This touch has picked it up, so the browser makes no tap of it. */
  const hasHeld = useRef(false);

  function liftNow() {
    const now = press.current;
    if (!now || !area) return;
    now.lifted = true;
    hasHeld.current = now.finger;
    window.clearTimeout(now.timer);
    try {
      now.holder.setPointerCapture(now.pointer);
    } catch {
      // The pointer has already gone; the release will tidy up.
    }
    const box = (whole?.current ?? now.holder).getBoundingClientRect();
    area.lift(
      {
        id,
        type,
        node: face,
        className: faceClass,
        hangs,
        fast: Boolean(onTug),
        width: box.width,
        height: box.height,
      },
      { x: box.left, y: box.top },
      { x: now.x, y: now.y },
      whole?.current ?? now.holder,
    );
    onTug?.();
  }

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    if (!area || !movable || event.button !== 0) return;
    const finger = event.pointerType === "touch";
    hasHeld.current = false;
    press.current = {
      holder: event.currentTarget,
      pointer: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      finger,
      on: event.target,
      lifted: false,
    };
    if (finger && lift === "hold") {
      press.current.timer = window.setTimeout(liftNow, HOLD_MS);
    }
    if (!finger) {
      // A quick mouse has left a small piece before it counts as pulled. What
      // was pressed holds on to it, not the piece around that: whatever holds
      // the mouse is also what gets its click.
      try {
        (event.target as Element).setPointerCapture(event.pointerId);
      } catch {
        // Nothing to hold on to; moves over the piece itself still count.
      }
    }
  }

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    const now = press.current;
    if (!now || now.pointer !== event.pointerId || !area) return;
    if (!now.lifted) {
      const dx = event.clientX - now.x;
      const dy = event.clientY - now.y;
      if (now.finger && lift === "hold") {
        // Moving before the hold is up means scrolling or swiping.
        if (Math.hypot(dx, dy) > HOLD_SLOP) {
          window.clearTimeout(now.timer);
          press.current = null;
        }
        return;
      }
      const decision = pullDecision(dx, dy, now.finger, axis);
      if (decision === "scroll") press.current = null;
      if (decision !== "lift") return;
      liftNow();
    }
    // A piece in the hand is not also a swipe of the row around it.
    event.stopPropagation();
    area.moveTo(event.clientX, event.clientY);
  }

  function onPointerUp(event: PointerEvent<HTMLElement>) {
    const now = press.current;
    press.current = null;
    if (!now) return;
    window.clearTimeout(now.timer);
    if (!now.lifted || !area) return;
    event.stopPropagation();
    // The click that follows a drag is not a tap.
    skipClick.current = true;
    window.setTimeout(() => {
      skipClick.current = false;
    }, 400);
    const isCarried = area.release(event.clientX, event.clientY);
    // Held a little long and let go in the same place: a slow tap.
    if (isCarried || lift !== "hold" || !(now.on instanceof Element)) return;
    skipClick.current = false;
    now.on.closest<HTMLElement>("button, a")?.click();
    skipClick.current = true;
  }

  function onTouchEnd(event: TouchEvent<HTMLElement>) {
    if (hasHeld.current && event.cancelable) event.preventDefault();
    hasHeld.current = false;
  }

  function onPointerCancel() {
    const now = press.current;
    press.current = null;
    window.clearTimeout(now?.timer);
    if (now?.lifted) area?.abandon();
  }

  function onClickCapture(event: MouseEvent<HTMLElement>) {
    if (!skipClick.current) return;
    skipClick.current = false;
    event.preventDefault();
    event.stopPropagation();
  }

  return {
    carried: area?.carrying?.id === id,
    pull: {
      className: styles.piece,
      "data-axis": lift === "hold" ? "y" : axis,
      "data-hold-to-move": lift === "hold" && movable ? "" : undefined,
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
      onTouchEnd,
      onClickCapture,
      // A long press must not open the phone's own menu over the piece.
      onContextMenu(event: MouseEvent<HTMLElement>) {
        if (press.current?.finger) event.preventDefault();
      },
    },
  };
}

/**
 * Something you can pick up: a piece of clothing in the dock, a thing on the
 * packing list, the marker on the board. It is a button, so a tap, Enter or
 * Space calls `onActivate`, which should do what the usual drop does.
 *
 * `lift="pull"` (the default) lifts it as soon as the finger moves across
 * the row it sits in, with no waiting: `axis` says which way that row
 * scrolls, so scrolling still works. `lift="hold"` lifts it after a short
 * press and hold, for rows in a list that also swipe sideways. A mouse
 * always lifts it by dragging.
 *
 * The copy in the hand has `data-in-hand`, so a drawing with its own shadow
 * can let it drop further there (`[data-in-hand] .card`). Such a piece turns
 * the shared shadow off with the class `[--hand-shadow:none]`.
 */
export function DragPiece({
  id,
  type,
  axis,
  lift,
  onActivate,
  movable = true,
  carries,
  hangs,
  onTug,
  disabled = false,
  className,
  children,
  ...rest
}: Pull & {
  /** The tap that does what dragging does. */
  onActivate?: () => void;
  /** For a grip: the thing it belongs to, which is what the hand carries. */
  carries?: { whole: RefObject<HTMLElement | null>; face: ReactNode };
  disabled?: boolean;
} & Omit<ComponentProps<"button">, "id" | "type" | "onClick">) {
  const { carried, pull } = useDragPiece({
    id,
    type,
    axis,
    lift,
    hangs,
    onTug,
    movable: movable && !disabled,
    whole: carries?.whole,
    face: carries?.face ?? children,
    faceClass: carries ? undefined : className,
  });
  return (
    <button
      {...rest}
      {...pull}
      type="button"
      disabled={disabled}
      className={cn(pull.className, className)}
      data-empty={carried ? "" : undefined}
      onClick={onActivate && (() => onActivate())}
    >
      {children}
    </button>
  );
}

/**
 * What is in the hand right now and which target it is over, or null. For a
 * screen that shows what a drop would do before the piece is let go.
 */
export function useCarried(): {
  id: string;
  type?: string;
  over: string | null;
} | null {
  const area = use(AreaContext);
  if (!area?.carrying) return null;
  const { id, type } = area.carrying;
  return { id, type, over: area.over };
}

/**
 * Makes any element a place pieces can be dropped. Returns a `ref` for the
 * element, `armed` while a fitting piece is in the hand, and `over` while
 * that piece is on it. `DropTarget` is the ready-made version.
 */
export function useDropTarget(
  id: string,
  accepts?: string[],
  { near = 0, draws = false }: { near?: number; draws?: boolean } = {},
) {
  const area = use(AreaContext);
  const element = useRef<HTMLElement | null>(null);
  const ref = useCallback((node: HTMLElement | null) => {
    element.current = node;
  }, []);
  const add = area?.addTarget;
  const kinds = accepts?.join("|");
  useEffect(() => {
    if (!add || !element.current) return;
    return add(id, {
      element: element.current,
      accepts: kinds === undefined ? undefined : kinds.split("|"),
      near,
      draws,
    });
  }, [add, id, kinds, near, draws]);

  const piece = area?.carrying;
  const armed = Boolean(piece && fits(accepts, piece));
  return { ref, armed, over: armed && area?.over === id };
}

/**
 * A place pieces can be dropped: the figure, the bag, a pocket. It shows a
 * dashed outline while a piece that fits is in the hand, and a solid one
 * while that piece is over it.
 */
export function DropTarget({
  id,
  accepts,
  near,
  draws,
  takes,
  children,
  className,
}: {
  id: string;
  /** The kinds of piece it takes. Leave out to take any. */
  accepts?: string[];
  /** How many pixels around it still count as on it. */
  near?: number;
  /**
   * Draws a piece in: a short slide toward it is enough, without carrying the
   * piece all the way. For the one place that is the obvious way to go.
   */
  draws?: boolean;
  /** "in" for a bag: what is let go shrinks into it, and it gives a little. */
  takes?: "in";
  children: ReactNode;
  className?: string;
}) {
  const { ref, armed, over } = useDropTarget(id, accepts, {
    near,
    draws,
  });
  return (
    <div
      ref={ref}
      className={cn(styles.target, className)}
      data-takes={takes}
      data-armed={armed ? "" : undefined}
      data-over={over ? "" : undefined}
    >
      {children}
    </div>
  );
}

/**
 * The place on her where the piece in the hand belongs, lit up. Put it in
 * the `DropTarget` while a piece that fits is carried (`useCarried` says so),
 * with the piece's own drawing inside: its shape is what lights up, brighter
 * once the piece is over her. It is also exactly where the piece lands.
 */
export function DropSpot({
  at,
  children,
}: {
  /** Its place in percent of what it lies on, from the top left. */
  at: { left: number; top: number; width: number; height: number };
  children: ReactNode;
}) {
  return (
    <div
      aria-hidden="true"
      data-spot=""
      className={styles.spot}
      style={{
        left: `${at.left}%`,
        top: `${at.top}%`,
        width: `${at.width}%`,
        height: `${at.height}%`,
      }}
    >
      {children}
    </div>
  );
}
