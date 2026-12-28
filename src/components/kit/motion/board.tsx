"use client";

import { Check, type LucideIcon, Plus } from "lucide-react";
import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";
import { DragArea, DragPiece, useDropTarget } from "./drag";
import {
  boardSize,
  boardSpots,
  hopTime,
  roadBetween,
  type Spot,
} from "./logic";
import styles from "./motion.module.css";
import { useReducedMotion } from "./use-reduced-motion";

/**
 * One game piece: a thick round counter, or a tile. It has a lit top and a
 * side you can see, rises when chosen and sinks when pressed. Put it inside
 * the button or link it belongs to; on its own it is only a picture.
 */
export function GamePiece({
  icon: Icon,
  color,
  shape = "counter",
  material = "painted",
  size = 48,
  chosen = false,
  maybe = false,
  mark,
  className,
}: {
  icon: LucideIcon;
  /** Any CSS colour, best a theme one: "var(--stop-food)". */
  color?: string;
  shape?: "counter" | "tile";
  material?: "painted" | "wood";
  size?: number;
  chosen?: boolean;
  /** Undecided: hatched, with a dashed edge. */
  maybe?: boolean;
  /** Red for something still to do, a teal check for done. */
  mark?: "todo" | "done";
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(styles.token, className)}
      data-shape={shape}
      data-material={material}
      data-chosen={chosen ? "" : undefined}
      data-maybe={maybe ? "" : undefined}
      style={{ "--piece": color, "--size": `${size}px` } as CSSProperties}
    >
      <Icon style={{ width: size * 0.46, height: size * 0.46 }} />
      {mark && (
        <span className={styles.tokenMark} data-mark={mark}>
          {mark === "done" && <Check className="size-3" strokeWidth={4} />}
        </span>
      )}
    </span>
  );
}

/** The marker when no figure is given: a turned pawn, lit from the left. */
export function Pawn({ color = "#c22e18" }: { color?: string }) {
  const id = useId();
  return (
    <svg aria-hidden="true" viewBox="0 0 36 54" className="block w-full">
      <defs>
        <linearGradient id={id} x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.1" />
          <stop offset="0.3" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.38" />
        </linearGradient>
      </defs>
      {[color, `url(#${id})`].map((fill) => (
        <g key={fill} fill={fill}>
          <path d="M14 21h8c0 11 3 17 8 22H6c5-5 8-11 8-22Z" />
          <path d="M3 44c0-3 7-5 15-5s15 2 15 5v4c0 3-7 5.5-15 5.5S3 51 3 48Z" />
          <ellipse cx="18" cy="21.5" rx="8.5" ry="3.2" />
          <circle cx="18" cy="11" r="10" />
        </g>
      ))}
    </svg>
  );
}

export type BoardStop = {
  id: string;
  /** "Ski lesson". On an open space, what it is waiting for: "Evening". */
  label: string;
  /** A second, quieter line: "9:30 AM". */
  detail?: string;
  icon?: LucideIcon;
  color?: string;
  maybe?: boolean;
  mark?: "todo" | "done";
  /** An empty space, drawn as a dashed ring that takes a piece. */
  open?: boolean;
};

/**
 * A day, or a whole trip, as a board game: the screen is the board, a raised
 * path winds down it, a thick piece stands on each stop, and a marker walks
 * the path one hop at a time.
 *
 * Tap a stop and the marker walks there; or pick the marker up and set it
 * down on any stop; or tap the marker for the next one. With `onPlace`, the
 * pieces themselves can be carried to an open space: hold one with a finger,
 * or drag it with a mouse. Offer the same as a button ("Move to…") in what
 * the stop opens, since a hold is hidden and a keyboard cannot do it.
 *
 * The board only shows and reports. The screen keeps the plans, changes them
 * in `onPlace`, and offers Undo with the kit's `toast()`.
 */
export function PathBoard({
  label,
  stops,
  at,
  onArrive,
  onOpen,
  onPlace,
  doneTo,
  columns = 3,
  marker,
  markerName = "Marker",
  className,
}: {
  /** What the board shows, for screen readers: "Saturday as a board". */
  label: string;
  /** In the order they happen. */
  stops: BoardStop[];
  /** The id of the stop the marker is on. */
  at: string;
  /** The marker was sent to this stop. */
  onArrive: (id: string) => void;
  /** An open space was tapped. */
  onOpen?: (id: string) => void;
  /** A piece was set down on an open space. */
  onPlace?: (id: string, space: string) => void;
  /** The stop that has been reached in real life: the road up to it is teal. */
  doneTo?: string;
  columns?: number;
  /** What walks the path: a person's figure. A pawn when left out. */
  marker?: ReactNode;
  /** Whose marker it is, for screen readers. */
  markerName?: string;
  className?: string;
}) {
  const still = useReducedMotion();
  const spots = boardSpots(stops.length, columns);
  const { rows, height } = boardSize(stops.length, columns);
  const done = stops.findIndex((stop) => stop.id === doneTo);
  const target = Math.max(
    0,
    stops.findIndex((stop) => stop.id === at),
  );

  // The marker goes stop by stop, never straight across the board.
  const [walked, setWalked] = useState(target);
  const [hops, setHops] = useState(0);
  const [step, setStep] = useState(220);
  const lastHop = useRef(0);
  /** Milliseconds per hop on the walk under way, or 0 between walks. */
  const pace = useRef(0);
  const standing = still
    ? target
    : Math.min(walked, Math.max(stops.length - 1, 0));
  useEffect(() => {
    if (still || standing === target) {
      pace.current = 0;
      return;
    }
    pace.current ||= hopTime(Math.abs(target - standing));
    const time = pace.current;
    const wait = Math.max(0, lastHop.current + time - performance.now());
    const timer = window.setTimeout(() => {
      lastHop.current = performance.now();
      setStep(time);
      setHops((count) => count + 1);
      setWalked(standing + Math.sign(target - standing));
    }, wait);
    return () => window.clearTimeout(timer);
  }, [still, standing, target]);

  if (stops.length === 0) return null;
  const here = spots[standing];
  const firm = stops.filter((stop) => !stop.open);
  const next = firm[firm.findIndex((stop) => stop.id === at) + 1] ?? firm[0];

  function dropped(piece: string, place: string) {
    if (piece !== "marker") return onPlace?.(piece, place);
    // Set down by hand, so there is nothing left to walk.
    setWalked(stops.findIndex((stop) => stop.id === place));
    setHops(0);
    onArrive(place);
  }

  return (
    <DragArea onDrop={dropped} reach={64}>
      <section
        aria-label={label}
        className={cn(styles.board, className)}
        style={
          {
            "--board-h": height,
            "--spot-w": Math.round(330 / columns),
          } as CSSProperties
        }
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className={styles.boardRoad}
        >
          <path className={styles.roadEdge} d={road(spots)} />
          <path className={styles.roadTop} d={road(spots)} />
          {done > 0 && (
            <path
              className={styles.roadDone}
              d={road(spots.slice(0, done + 1))}
            />
          )}
          <path className={styles.roadSpaces} d={road(spots)} />
        </svg>
        {emptyCorners(stops.length, columns, rows).map((place) => (
          <Pines key={place.x} x={place.x} y={place.y} />
        ))}
        <ol className={styles.boardSpots}>
          {stops.map((stop, index) => (
            <Stop
              key={stop.id}
              stop={stop}
              x={spots[index].x}
              y={spots[index].y}
              isAt={stop.id === at}
              movable={onPlace !== undefined}
              onTap={() => (stop.open ? onOpen?.(stop.id) : onArrive(stop.id))}
            />
          ))}
        </ol>
        <div
          className={styles.markerTrack}
          data-still={hops === 0 ? "" : undefined}
          style={
            {
              "--mx": here.x,
              "--my": here.y,
              "--step": `${step}ms`,
            } as CSSProperties
          }
        >
          <div className={styles.markerSpot}>
            <span className={styles.markerShadow} />
            <DragPiece
              id="marker"
              type="marker"
              axis="none"
              className={styles.marker}
              aria-label={`${markerName}, at ${stops[target].label}. Go to ${next?.label ?? "the start"}`}
              onActivate={() => next && onArrive(next.id)}
            >
              <span
                key={hops}
                className={styles.markerBody}
                data-hop={hops > 0 ? "" : undefined}
              >
                {marker ?? <Pawn />}
              </span>
            </DragPiece>
          </div>
        </div>
      </section>
    </DragArea>
  );
}

const road = (spots: Spot[]) =>
  spots
    .slice(1)
    .map((spot, index) => roadBetween(spots[index], spot))
    .join("");

/** The places in the last row that the path does not reach. */
function emptyCorners(stops: number, columns: number, rows: number): Spot[] {
  return boardSpots(rows * columns, columns).slice(stops);
}

/** A stand of wooden trees, cut from the same plank as the pieces. */
function Pines({ x, y }: Spot) {
  const tree = "M0-40 12-20H7L18 0H4V9H-4V0H-18L-7-20H-12Z";
  return (
    <svg
      aria-hidden="true"
      viewBox="-46 -46 92 64"
      className={styles.scenery}
      style={{ left: `${x}%`, top: `${y}%` }}
    >
      <ellipse cx="2" cy="11" rx="40" ry="6" fill="#3c200a" opacity="0.25" />
      {[
        { at: -22, size: 0.74, side: "#24503f", face: "#3c7a5f" },
        { at: 23, size: 0.82, side: "#24503f", face: "#478a6b" },
        { at: 0, size: 1.05, side: "#1f4638", face: "#2f6b53" },
      ].map(({ at, size, side, face }) => (
        <g key={at} transform={`translate(${at} 4) scale(${size})`}>
          <path d={tree} fill={side} transform="translate(3 3)" />
          <path d={tree} fill={face} />
          <path d="M0-40 12-20H7L0-32-7-20H-12Z" fill="#fff" opacity="0.85" />
        </g>
      ))}
    </svg>
  );
}

/** One stop on the path: its piece and name, or an open space. */
function Stop({
  stop,
  x,
  y,
  isAt,
  movable,
  onTap,
}: {
  stop: BoardStop;
  x: number;
  y: number;
  isAt: boolean;
  movable: boolean;
  onTap: () => void;
}) {
  // The marker goes to a plan; a plan goes to an open space.
  const { ref, armed, over } = useDropTarget(
    stop.id,
    stop.open ? ["plan"] : ["marker"],
  );
  const words = [stop.label, stop.detail, stop.maybe && "a maybe"]
    .filter(Boolean)
    .join(", ");
  return (
    <li
      className={styles.spot}
      data-open={stop.open ? "" : undefined}
      data-at={isAt ? "" : undefined}
      data-armed={armed ? "" : undefined}
      data-over={over ? "" : undefined}
      style={{ left: `${x}%`, top: `${y}%` }}
    >
      <span ref={ref} className={styles.spotRing} />
      <div className={styles.spotHang}>
        {stop.open ? (
          <button
            type="button"
            aria-label={`${stop.label}, open. Add a plan`}
            className={styles.spotButton}
            onClick={onTap}
          >
            <Plus className="size-5" aria-hidden />
            <span className={styles.spotDetail}>{stop.label}</span>
          </button>
        ) : (
          <DragPiece
            id={stop.id}
            type="plan"
            lift="hold"
            movable={movable}
            aria-label={words}
            aria-current={isAt ? "step" : undefined}
            className={styles.spotButton}
            onActivate={onTap}
          >
            <GamePiece
              icon={stop.icon ?? Check}
              color={stop.color}
              maybe={stop.maybe}
              mark={stop.mark}
              chosen={isAt}
            />
            <span className={styles.spotFlag}>
              <span className={styles.spotName}>{stop.label}</span>
              {stop.detail && (
                <span className={styles.spotDetail}>{stop.detail}</span>
              )}
            </span>
          </DragPiece>
        )}
      </div>
    </li>
  );
}
