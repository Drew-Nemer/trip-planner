"use client";

import {
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import {
  type Box,
  type Camera,
  type Edges,
  flight,
  inSight,
  type Spot,
  within,
  worldAt,
  zoomAround,
} from "./project";

/** A finger that moved less than this has tapped. */
const TAP = 6;
/** Two taps this quick and this near each other are one double tap. */
const DOUBLE = { within: 300, apart: 30 };
/** How much of its speed a let go map loses each millisecond. */
const FRICTION = 0.0045;

type Finger = Spot & { id: number };

const between = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);
const middle = (a: Spot, b: Spot) => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});
const eased = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);

/**
 * The camera above the map, and everything that moves it: a finger that
 * drags or throws it, two that pinch, a wheel, two quick taps and the keys.
 * It is kept outside of React, since it moves with each frame. `onMove` is
 * told of every move, `onHand` when somebody moves it by hand.
 */
export function useCamera({
  stage,
  box,
  onMove,
  onHand,
}: {
  stage: RefObject<HTMLElement | null>;
  box: Box | null;
  onMove: () => void;
  onHand: () => void;
}) {
  const camera = useRef<Camera | null>(null);
  const size = useRef(box);
  const told = useRef({ onMove, onHand });
  useLayoutEffect(() => {
    size.current = box;
    told.current = { onMove, onHand };
  });

  const frame = useRef(0);
  const stop = useCallback(() => cancelAnimationFrame(frame.current), []);
  /** Calls a step with each frame until it says that it is done. */
  const run = useCallback(
    (step: (time: number) => boolean) => {
      stop();
      const next = (time: number) => {
        if (step(time)) frame.current = requestAnimationFrame(next);
      };
      frame.current = requestAnimationFrame(next);
    },
    [stop],
  );
  const set = useCallback((next: Camera) => {
    camera.current = next;
    told.current.onMove();
  }, []);

  /** Goes somewhere by itself. With no time it is there at once. */
  const flyTo = useCallback(
    (to: Camera, ms: number) => {
      const from = camera.current;
      if (!from || ms === 0) {
        stop();
        set(to);
        return;
      }
      let begun: number | undefined;
      run((time) => {
        begun ??= time;
        const t = Math.min(1, (time - begun) / ms);
        if (size.current) set(flight(from, to, size.current, eased(t)));
        return t < 1;
      });
    },
    [run, set, stop],
  );

  /** Moves no further than it takes to keep a spot in sight, bit by bit. */
  const follow = useCallback(
    (spot: () => Spot | null, edges: Edges, isAtOnce: boolean) => {
      run(() => {
        const [now, at, room] = [camera.current, spot(), size.current];
        if (!now || !at || !room) return false;
        const to = inSight(now, at, room, edges);
        const far = between(now, to) * worldAt(now.zoom);
        if (far < 0.5) return false;
        const part = isAtOnce ? 1 : 0.16;
        set({
          zoom: now.zoom,
          x: now.x + (to.x - now.x) * part,
          y: now.y + (to.y - now.y) * part,
        });
        return !isAtOnce;
      });
    },
    [run, set],
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: the stage is there from the start
  useEffect(() => {
    const ground = stage.current;
    if (!ground) return;
    const fingers: Finger[] = [];
    let isDragging = false;
    /** Set while the click that ends a drag may still come. */
    let wasDragged = false;
    let speed = { x: 0, y: 0, at: 0 };
    let start: Spot = { x: 0, y: 0 };
    let lastTap: (Spot & { time: number }) | null = null;

    const spotOf = (event: MouseEvent): Spot => {
      const { left, top } = ground.getBoundingClientRect();
      return { x: event.clientX - left, y: event.clientY - top };
    };
    const byHand = () => {
      stop();
      told.current.onHand();
    };
    const pan = (dx: number, dy: number) => {
      const [now, room] = [camera.current, size.current];
      if (!now || !room) return;
      const world = worldAt(now.zoom);
      set(
        within(
          { zoom: now.zoom, x: now.x - dx / world, y: now.y - dy / world },
          room,
        ),
      );
    };
    const zoom = (at: Spot, by: number) => {
      const [now, room] = [camera.current, size.current];
      if (now && room) set(zoomAround(now, room, at, now.zoom + by));
    };

    const down = (event: PointerEvent) => {
      if (event.button || fingers.length === 2) return;
      // Nothing glides on under a hand that lies on it.
      stop();
      if (fingers.length === 0) {
        start = spotOf(event);
        isDragging = false;
        wasDragged = false;
      }
      fingers.push({ id: event.pointerId, ...spotOf(event) });
      speed = { x: 0, y: 0, at: event.timeStamp };
    };
    const move = (event: PointerEvent) => {
      const finger = fingers.find(({ id }) => id === event.pointerId);
      if (!finger) return;
      const at = spotOf(event);
      if (!isDragging) {
        if (fingers.length === 1 && between(at, start) < TAP) return;
        isDragging = true;
        wasDragged = true;
        for (const { id } of fingers) ground.setPointerCapture(id);
        byHand();
      }
      const before = { x: finger.x, y: finger.y };
      const other = fingers.find((one) => one !== finger);
      Object.assign(finger, at);
      if (!other) {
        const [dx, dy] = [at.x - before.x, at.y - before.y];
        pan(dx, dy);
        const took = Math.max(1, event.timeStamp - speed.at);
        const share = Math.min(1, took / 40);
        speed = {
          x: speed.x + (dx / took - speed.x) * share,
          y: speed.y + (dy / took - speed.y) * share,
          at: event.timeStamp,
        };
        return;
      }
      const [was, is] = [middle(before, other), middle(at, other)];
      pan(is.x - was.x, is.y - was.y);
      const [apart, now] = [between(before, other), between(at, other)];
      if (apart > 10 && now > 10) zoom(is, Math.log2(now / apart));
    };
    const up = (event: PointerEvent) => {
      const index = fingers.findIndex(({ id }) => id === event.pointerId);
      if (index === -1) return;
      const [finger] = fingers.splice(index, 1);
      if (fingers.length > 0) {
        speed = { x: 0, y: 0, at: event.timeStamp };
        return;
      }
      if (isDragging) {
        isDragging = false;
        // Held still before letting go, it stays where it was put.
        if (event.timeStamp - speed.at < 60) glide();
        return;
      }
      if (event.type !== "pointerup") return;
      const onButton = (event.target as Element).closest("button, a");
      const tap = { x: finger.x, y: finger.y, time: event.timeStamp };
      if (
        !onButton &&
        lastTap &&
        tap.time - lastTap.time < DOUBLE.within &&
        between(tap, lastTap) < DOUBLE.apart
      ) {
        lastTap = null;
        byHand();
        const [now, room] = [camera.current, size.current];
        if (now && room) {
          flyTo(zoomAround(now, room, tap, now.zoom + 1.2), 260);
        }
        return;
      }
      lastTap = onButton ? null : tap;
    };
    const glide = () => {
      let last: number | undefined;
      let { x, y } = speed;
      run((time) => {
        const took = Math.min(40, time - (last ?? time - 16));
        last = time;
        pan(x * took, y * took);
        const kept = Math.exp(-FRICTION * took);
        x *= kept;
        y *= kept;
        return Math.hypot(x, y) > 0.02;
      });
    };
    // A drag that ends on a pin is not a tap on it.
    const click = (event: MouseEvent) => {
      if (!wasDragged || event.detail === 0) return;
      wasDragged = false;
      event.preventDefault();
      event.stopPropagation();
    };
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      byHand();
      const lines = event.deltaMode === 1 ? 16 : 1;
      // Two fingers that pinch a trackpad come as a wheel with Ctrl held.
      const strength = event.ctrlKey ? 0.012 : 0.0028;
      const by = -event.deltaY * lines * strength;
      zoom(spotOf(event), Math.max(-0.6, Math.min(0.6, by)));
    };
    const key = (event: KeyboardEvent) => {
      if (event.target !== ground) return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const [now, room] = [camera.current, size.current];
      if (!now || !room) return;
      const step = 90 / worldAt(now.zoom);
      const by: Record<string, Partial<Camera>> = {
        ArrowLeft: { x: now.x - step },
        ArrowRight: { x: now.x + step },
        ArrowUp: { y: now.y - step },
        ArrowDown: { y: now.y + step },
        "+": { zoom: now.zoom + 0.7 },
        "=": { zoom: now.zoom + 0.7 },
        "-": { zoom: now.zoom - 0.7 },
      };
      const change = by[event.key];
      if (!change) return;
      event.preventDefault();
      byHand();
      flyTo(within({ ...now, ...change }, room), 160);
    };

    ground.addEventListener("pointerdown", down);
    ground.addEventListener("pointermove", move);
    ground.addEventListener("pointerup", up);
    ground.addEventListener("pointercancel", up);
    ground.addEventListener("click", click, true);
    ground.addEventListener("wheel", wheel, { passive: false });
    ground.addEventListener("keydown", key);
    return () => {
      stop();
      ground.removeEventListener("pointerdown", down);
      ground.removeEventListener("pointermove", move);
      ground.removeEventListener("pointerup", up);
      ground.removeEventListener("pointercancel", up);
      ground.removeEventListener("click", click, true);
      ground.removeEventListener("wheel", wheel);
      ground.removeEventListener("keydown", key);
    };
  }, []);

  return useMemo(() => ({ camera, flyTo, follow }), [flyTo, follow]);
}
