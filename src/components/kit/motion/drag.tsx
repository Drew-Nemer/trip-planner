"use client";

import {
  type ComponentProps,
  createContext,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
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
  type Box,
  edgePush,
  HOLD_MS,
  HOLD_SLOP,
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
  width: number;
  height: number;
};
type Target = {
  element: HTMLElement;
  accepts?: string[];
  /** A short slide toward it counts as letting go on it. */
  draws?: boolean;
};
type Point = { x: number; y: number };

type Area = {
  carrying: Carried | null;
  over: string | null;
  addTarget: (id: string, target: Target) => () => void;
  lift: (piece: Carried, home: Point, press: Point) => void;
  moveTo: (x: number, y: number) => void;
  release: (x: number, y: number) => void;
  abandon: () => void;
};

const sizeOf = (box: Box) => (box.right - box.left) * (box.bottom - box.top);

/** How near an edge, in pixels, a carried piece makes things scroll. */
const SCROLL_ZONE = 48;

/** The nearest thing around a point on screen that scrolls sideways. */
function sidewaysAt(at: Point): HTMLElement | null {
  let element = document.elementFromPoint(at.x, at.y)?.parentElement ?? null;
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

const fits = (target: Target, piece: Carried) =>
  !target.accepts ||
  (piece.type !== undefined && target.accepts.includes(piece.type));

/**
 * A piece held near an edge brings along what is past it: the page up and
 * down, and a sideways row of days left and right. An edge only counts once
 * the piece has been away from it, so lifting something out of a tray at the
 * bottom of the screen does not scroll at once. Says whether anything moved.
 */
function scrollAlong(now: {
  at: Point;
  edges: { x: boolean; y: boolean };
}): boolean {
  const down = edgePush(now.at.y, 0, window.innerHeight, SCROLL_ZONE);
  const row = sidewaysAt(now.at);
  const box = row?.getBoundingClientRect();
  const along = box
    ? edgePush(
        now.at.x,
        Math.max(0, box.left),
        Math.min(window.innerWidth, box.right),
        SCROLL_ZONE,
      )
    : 0;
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
 * anywhere else, or press Escape, and it returns to its place. Held near an
 * edge, it scrolls the page, or a sideways row, to places out of sight.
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
}: {
  onDrop: (pieceId: string, targetId: string) => void;
  /** How close, in pixels, counts as "on" a target. For small targets. */
  reach?: number;
  children: ReactNode;
  className?: string;
}) {
  const [carrying, setCarrying] = useState<Carried | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const targets = useRef(new Map<string, Target>());
  const copy = useRef<HTMLDivElement>(null);
  const hand = useRef<{
    piece: Carried;
    home: Point;
    press: Point;
    at: Point;
    boxes: { id: string; box: Box; draws?: boolean }[];
    over: string | null;
    frame: number;
    returning: boolean;
    edges: { x: boolean; y: boolean };
  } | null>(null);
  const dropped = useRef(onDrop);
  useEffect(() => {
    dropped.current = onDrop;
  }, [onDrop]);

  const measure = useCallback(() => {
    const now = hand.current;
    if (!now) return;
    now.boxes = [...targets.current]
      .filter(([, target]) => fits(target, now.piece))
      .map(([id, { element, draws }]) => {
        const { left, top, right, bottom } = element.getBoundingClientRect();
        return { id, draws, box: { left, top, right, bottom } };
      })
      // A row inside a day wins over the day around it.
      .sort((a, b) => sizeOf(a.box) - sizeOf(b.box));
  }, []);

  /** Puts the copy where the finger is, or back where the piece came from. */
  const place = useCallback(() => {
    const now = hand.current;
    const element = copy.current;
    if (!now || !element) return;
    const dx = now.returning ? 0 : now.at.x - now.press.x;
    const dy = now.returning ? 0 : now.at.y - now.press.y;
    element.style.setProperty("--x", `${now.home.x + dx}px`);
    element.style.setProperty("--y", `${now.home.y + dy}px`);
  }, []);

  const end = useCallback(() => {
    if (hand.current?.frame) cancelAnimationFrame(hand.current.frame);
    hand.current = null;
    setCarrying(null);
    setOver(null);
  }, []);

  const abandon = useCallback(() => {
    const now = hand.current;
    if (!now || now.returning) return;
    now.returning = true;
    now.over = null;
    setOver(null);
    copy.current?.setAttribute("data-returning", "");
    place();
    window.setTimeout(() => {
      if (hand.current === now) end();
    }, 240);
  }, [end, place]);

  const area = useMemo<Area>(
    () => ({
      carrying,
      over,
      addTarget(id, target) {
        targets.current.set(id, target);
        return () => {
          if (targets.current.get(id) === target) targets.current.delete(id);
        };
      },
      lift(piece, home, press) {
        hand.current = {
          piece,
          home,
          press,
          at: press,
          boxes: [],
          over: null,
          frame: 0,
          returning: false,
          edges: { x: false, y: false },
        };
        measure();
        setCarrying(piece);
      },
      moveTo(x, y) {
        const now = hand.current;
        if (!now || now.returning) return;
        now.at = { x, y };
        if (now.frame) return;
        // One update a frame, however often the finger reports in.
        const follow = () => {
          now.frame = 0;
          if (hand.current !== now || now.returning) return;
          place();
          const id = landsOn(now.boxes, now.press, now.at, reach)?.id ?? null;
          if (id !== now.over) {
            now.over = id;
            setOver(id);
          }
          if (!scrollAlong(now)) return;
          measure();
          now.frame = requestAnimationFrame(follow);
        };
        now.frame = requestAnimationFrame(follow);
      },
      release(x, y) {
        const now = hand.current;
        if (!now || now.returning) return;
        const target = landsOn(now.boxes, now.press, { x, y }, reach);
        if (!target) return abandon();
        end();
        dropped.current(now.piece.id, target.id);
      },
      abandon,
    }),
    [carrying, over, measure, place, end, abandon, reach],
  );

  // The copy appears exactly over the piece it was lifted from.
  useLayoutEffect(() => {
    if (carrying) place();
  }, [carrying, place]);

  useEffect(() => {
    if (!carrying) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") abandon();
    };
    const selectable = document.body.style.userSelect;
    document.body.style.userSelect = "none";
    window.addEventListener("keydown", onKey);
    // Targets move when the page scrolls under a piece held still.
    window.addEventListener("scroll", measure, {
      capture: true,
      passive: true,
    });
    return () => {
      document.body.style.userSelect = selectable;
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", measure, { capture: true });
    };
  }, [carrying, abandon, measure]);

  // While a piece is in the hand the page must not scroll under the finger.
  // iPhones only honour this from a listener that was there before the touch
  // began, so it is always on and does nothing until something is carried.
  useEffect(() => {
    const hold = (event: TouchEvent) => {
      if (hand.current && event.cancelable) event.preventDefault();
    };
    document.addEventListener("touchmove", hold, { passive: false });
    return () => document.removeEventListener("touchmove", hold);
  }, []);

  return (
    <AreaContext value={area}>
      <div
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
            style={{ width: carrying.width, height: carrying.height }}
          >
            {carrying.node}
          </div>,
          document.body,
        )}
    </AreaContext>
  );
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
  /** For clothes on a rail: it swings once from its hook when lifted. */
  hangs?: boolean;
};

/**
 * Makes any element something you can pick up, for the few that cannot be a
 * `DragPiece` because they already are something else, such as a radio button
 * on the rail of hangers. Spread `pull` on the element. `whole` is what the
 * hand lifts, `face` what it carries, and `carried` is true while it does.
 *
 * A tap or a key still does what the element does by itself. Only the click
 * that ends a drag is taken away.
 */
export function useDragPiece({
  id,
  type,
  axis = "x",
  lift = "pull",
  movable = true,
  hangs = false,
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
    lifted: boolean;
    timer?: number;
  } | null>(null);
  const skipClick = useRef(false);

  function liftNow() {
    const now = press.current;
    if (!now || !area) return;
    now.lifted = true;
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
        width: box.width,
        height: box.height,
      },
      { x: box.left, y: box.top },
      { x: now.x, y: now.y },
    );
  }

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    if (!area || !movable || event.button !== 0) return;
    const finger = event.pointerType === "touch";
    press.current = {
      holder: event.currentTarget,
      pointer: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      finger,
      lifted: false,
    };
    if (finger && lift === "hold") {
      press.current.timer = window.setTimeout(liftNow, HOLD_MS);
    }
    if (!finger) {
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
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
    area.release(event.clientX, event.clientY);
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
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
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
export function useDropTarget(id: string, accepts?: string[], draws = false) {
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
      draws,
    });
  }, [add, id, kinds, draws]);

  const piece = area?.carrying;
  const armed = Boolean(
    piece &&
      (!accepts || (piece.type !== undefined && accepts.includes(piece.type))),
  );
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
  draws,
  children,
  className,
}: {
  id: string;
  /** The kinds of piece it takes. Leave out to take any. */
  accepts?: string[];
  /**
   * Draws a piece in: a short slide toward it is enough, without carrying the
   * piece all the way. For the one place that is the obvious way to go.
   */
  draws?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const { ref, armed, over } = useDropTarget(id, accepts, draws);
  return (
    <div
      ref={ref}
      className={cn(styles.target, className)}
      data-armed={armed ? "" : undefined}
      data-over={over ? "" : undefined}
    >
      {children}
    </div>
  );
}
