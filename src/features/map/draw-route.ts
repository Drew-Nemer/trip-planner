/** Draws the way between the places, on a canvas above the map. */
import type { TravelMode } from "@/lib/database.types";
import type { Drawn, Route } from "./journey";
import { alongLine } from "./line";
import { type Box, type Camera, type Spot, toScreen, worldAt } from "./project";

/** Trip's own colour, as on the boards along the path. */
const INK = "#302c7c";
const PAST = 0.32;
/** The other days, while one of them plays. */
const ASIDE = 0.25;

type Stroke = { width: number; dash?: number[] };

const STROKES: Partial<Record<TravelMode, Stroke>> = {
  // Round dots, like footsteps.
  walk: { width: 4.5, dash: [0.1, 9] },
  train: { width: 3.5, dash: [9, 6] },
  ferry: { width: 3.5, dash: [9, 6] },
  plane: { width: 3, dash: [2, 7] },
};
const ROAD: Stroke = { width: 4.5 };

/** Without a map behind it, faint lines show that the paper moves along. */
function drawGrid(ctx: CanvasRenderingContext2D, camera: Camera, box: Box) {
  const step = 96 * 2 ** (camera.zoom - Math.floor(camera.zoom));
  const world = worldAt(camera.zoom);
  const first = (at: number, half: number) => {
    const from = at * world - half;
    return Math.ceil(from / step) * step - from;
  };
  ctx.beginPath();
  for (let x = first(camera.x, box.width / 2); x < box.width; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, box.height);
  }
  for (let y = first(camera.y, box.height / 2); y < box.height; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(box.width, y);
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = "#e7e0d2";
  ctx.stroke();
}

/** The spots of a stretch from one part of it to another. */
function cut(line: Drawn, from: number, to: number): Spot[] {
  if (from === 0 && to === 1) return line.spots;
  const [first, last] = [alongLine(line, from), alongLine(line, to)];
  return [first, ...line.spots.slice(first.index + 1, last.index + 1), last];
}

function trace(
  ctx: CanvasRenderingContext2D,
  spots: Spot[],
  camera: Camera,
  box: Box,
) {
  ctx.beginPath();
  let before: Spot | null = null;
  for (const [index, spot] of spots.entries()) {
    const at = toScreen(camera, box, spot);
    // Points that fall on the same pixel add nothing to a long road.
    const isLast = index === spots.length - 1;
    if (before && !isLast && Math.hypot(at.x - before.x, at.y - before.y) < 1.5)
      continue;
    if (before) ctx.lineTo(at.x, at.y);
    else ctx.moveTo(at.x, at.y);
    before = at;
  }
}

/** Where they are among the stretches: what lies behind them is paler. */
export type Here = { moment: number; stretch: number; part: number };

export function drawRoute(
  ctx: CanvasRenderingContext2D,
  {
    route,
    camera,
    box,
    here,
    litDay,
    withGrid,
  }: {
    route: Route;
    camera: Camera;
    box: Box;
    here: Here;
    /** The only day at full strength, or null for all of them. */
    litDay: string | null;
    withGrid: boolean;
  },
) {
  if (withGrid) drawGrid(ctx, camera, box);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const at = Math.floor(here.moment);
  /** Each piece, how strong it is, and how it is drawn. */
  const pieces = route.stretches.flatMap((between, index) =>
    between.flatMap((line, stretch) => {
      if (line.length === 0) return [];
      const stroke = STROKES[line.mode] ?? ROAD;
      // The way to a new day belongs to that day.
      if (litDay && route.halts[index + 1].day !== litDay) {
        return [{ spots: line.spots, alpha: ASIDE, ...stroke }];
      }
      const done =
        index < at || (index === at && stretch < here.stretch)
          ? 1
          : index === at && stretch === here.stretch
            ? here.part
            : 0;
      return [
        ...(done > 0 ? [{ spots: cut(line, 0, done), alpha: PAST }] : []),
        ...(done < 1 ? [{ spots: cut(line, done, 1), alpha: 1 }] : []),
      ].map((piece) => ({ ...piece, ...stroke }));
    }),
  );
  for (const strength of [ASIDE, PAST, 1]) {
    const drawn = pieces.filter(({ alpha }) => alpha === strength);
    ctx.globalAlpha = strength;
    for (const { spots, width, dash } of drawn) {
      trace(ctx, spots, camera, box);
      ctx.setLineDash([]);
      if (strength === 1) {
        ctx.lineWidth = width + 4;
        ctx.strokeStyle = dash ? "rgb(255 255 255 / 0.75)" : "#ffffff";
        ctx.stroke();
      }
      ctx.setLineDash(dash ?? []);
      ctx.lineWidth = width;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}
