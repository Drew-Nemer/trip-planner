import type { Scene } from "@/features/pictures/scenery";
import { type Hill, see, share } from "./hill";
import type { Point, Route } from "./route";
import { chance, TREE_BOX, type TreeKind, treePicture } from "./trees";

/** How flat the ground looks from the hill: 0.5 is 30 degrees above it. */
const FLAT = 0.5;
const PLANKS = ["#f0e1c8", "#ead8ba", "#f4e8d3"];
const PLANK_SIDE = "#8a6a4c";
const STONES = ["#efe4cf", "#e6d9bf", "#f3ead9"];
const STONE_SIDE = "#a3917a";

export type Land = {
  near: string;
  far: string;
  /** What the road lies in. */
  edge: string;
  trees: TreeKind[];
};

const snow = (trees: TreeKind[]): Land => ({
  near: "#fdfeff",
  far: "#eef3f8",
  edge: "#d3e0e9",
  trees,
});
const grass = (trees: TreeKind[]): Land => ({
  near: "#eef2e2",
  far: "#e3ebd6",
  edge: "#cbd9ba",
  trees,
});
const stone = (near: string, far: string): Land => ({
  near,
  far,
  edge: "#dacfbd",
  trees: ["leafy", "lamp", "leafy"],
});

/** The ground of each landscape, going on from where its picture ends. */
export const LANDS: Record<Scene, Land> = {
  "snowy-mountains": snow(["fir"]),
  "snowy-forest": snow(["fir"]),
  "snowy-city": snow(["capped", "lamp", "capped"]),
  mountains: grass(["fir"]),
  forest: grass(["fir"]),
  lake: grass(["fir"]),
  countryside: grass(["leafy"]),
  beach: {
    near: "#fdf6e8",
    far: "#f8edd9",
    edge: "#ead7b3",
    trees: ["palm", "tuft", "tuft"],
  },
  desert: {
    near: "#fdeedd",
    far: "#f7e2c9",
    edge: "#e6c8a4",
    trees: ["cactus", "tuft", "cactus"],
  },
  city: stone("#f6f4ef", "#ebe9e4"),
  brownstones: stone("#f5efe5", "#ece4d7"),
  "old-town": stone("#f7f0e3", "#eee4d3"),
  downtown: stone("#f4f3f0", "#e9e8e4"),
  "harbor-city": stone("#f6f0e5", "#ede5d6"),
};

export type Slab = Point & { ahead: Point; aside: Point; tone: number };

/**
 * Cuts a line into slabs. The ground is seen at a slant, so a road that goes
 * across looks thinner than one that goes ahead.
 */
export function slabsOn(
  line: Point[],
  { half, step }: { half: number; step: number },
): Slab[] {
  const slabs: Slab[] = [];
  let left = 0;
  for (let i = 1; i < line.length; i += 1) {
    const [a, b] = [line[i - 1], line[i]];
    const [dx, dy] = [b.x - a.x, (b.y - a.y) / FLAT];
    const far = Math.hypot(dx, dy);
    if (!far) continue;
    const [ux, uy] = [dx / far, dy / far];
    for (; left <= far; left += step) {
      slabs.push({
        x: a.x + ux * left,
        y: a.y + uy * left * FLAT,
        ahead: { x: (ux * step) / 2, y: (uy * step * FLAT) / 2 },
        aside: { x: -uy * half, y: ux * half * FLAT },
        tone: slabs.length % 3,
      });
    }
    left -= far;
  }
  return slabs;
}

export type Tree = Point & { kind: TreeKind; tall: number };

/** Trees behind the rows and beside them, never on the road or on a sign. */
export function treesFor(
  route: Route,
  lands: Land[],
  { width, tall, back }: { width: number; tall: number; back: number },
): Tree[] {
  const rows = [...new Set(route.cells.map(({ y }) => Math.round(y / 20)))];
  return rows.flatMap((_, row) => {
    const inRow = route.cells.filter(
      ({ y }) => Math.round(y / 20) === rows[row],
    );
    const { y, place } = inRow[0];
    const count = Math.round(width / 62);
    return Array.from({ length: count }, (_, i): Tree => {
      const seed = row * 53 + i * 7;
      const kinds = lands[place].trees;
      return {
        x: ((i + chance(seed)) / count - 0.5) * width * 1.15,
        y: y + back + chance(seed + 3) * tall * 0.5,
        kind: kinds[Math.floor(chance(seed + 1) * kinds.length)],
        tall: tall * (0.7 + chance(seed + 2) * 0.5),
      };
    }).filter(
      (tree) => !inRow.some((cell) => Math.abs(cell.x - tree.x) < tall * 1.1),
    );
  });
}

function drawSlabs(
  ctx: CanvasRenderingContext2D,
  hill: Hill,
  slabs: Slab[],
  tones: string[],
  side: string,
  deep: number,
) {
  for (const { x, y, ahead, aside, tone } of slabs) {
    const { scale } = see(hill, { x, y });
    const corners = [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ].map(([a, b]) =>
      see(hill, {
        x: x + aside.x * a + ahead.x * b * 0.92,
        y: y + aside.y * a + ahead.y * b * 0.92,
      }),
    );
    for (const [down, fill] of [
      [deep * scale, side],
      [0, tones[tone]],
    ] as const) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      for (const corner of corners) ctx.lineTo(corner.x, corner.y + down);
      ctx.closePath();
      ctx.fill();
    }
  }
}

const views = new Map<string, HTMLCanvasElement>();

/** How much ground a skyline keeps under it, to fade into the real one. */
const VERGE = { phone: 44, wide: 64 };

/** The skyline behind a place, faded into the air and into the ground. */
function viewOf(picture: HTMLImageElement, wide: boolean) {
  const kept = views.get(picture.src);
  if (kept) return kept;
  const [w, horizon] = wide ? [1280, 330] : [390, 300];
  const zoom = picture.naturalWidth / w;
  const [above, below] = wide ? [190, VERGE.wide] : [138, VERGE.phone];
  const tall = above + below;
  const paper = document.createElement("canvas");
  paper.width = picture.naturalWidth;
  paper.height = tall * zoom;
  const ctx = paper.getContext("2d");
  if (!ctx) return paper;
  ctx.drawImage(picture, 0, -(horizon - above) * zoom);
  ctx.globalCompositeOperation = "destination-in";
  const fade = ctx.createLinearGradient(0, 0, 0, paper.height);
  fade.addColorStop(0, "rgb(0 0 0 / 0)");
  fade.addColorStop((above * 0.62) / tall, "rgb(0 0 0 / 0.9)");
  fade.addColorStop((above - 8) / tall, "#000");
  fade.addColorStop(1, "rgb(0 0 0 / 0)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, paper.width, paper.height);
  views.set(picture.src, paper);
  return paper;
}

/** The ground, the views between two places, the trees and the road. */
export function paint(
  ctx: CanvasRenderingContext2D,
  {
    width,
    height,
    horizon,
    hill,
    route,
    lands,
    pictures,
    bed,
    road,
    paths,
    trees,
    big,
  }: {
    width: number;
    height: number;
    horizon: number;
    hill: Hill;
    route: Route;
    lands: Land[];
    pictures: (HTMLImageElement | undefined)[];
    bed: Slab[];
    road: Slab[];
    paths: Slab[];
    trees: Tree[];
    big: boolean;
  },
) {
  const shown = (y: number) => {
    const at = see(hill, { x: 0, y }).y;
    return at > horizon - 20 && at < height + 60;
  };
  const borders = route.places.map(({ from, to }) => ({
    top: Math.max(horizon, see(hill, { x: 0, y: to }).y),
    bottom: see(hill, { x: 0, y: from }).y,
  }));
  const seen = lands
    .map((_, place) => place)
    .filter(
      (place) =>
        borders[place].bottom >= horizon && borders[place].top <= height,
    )
    .reverse();

  // First the ground of each place, the furthest first. Where it ends stands
  // its own skyline, in front of the place after it.
  for (const place of seen) {
    const { top, bottom } = borders[place];
    const { near, far } = lands[place];
    const sheet = ctx.createLinearGradient(
      0,
      top,
      0,
      Math.max(bottom, top + 1),
    );
    sheet.addColorStop(0, far);
    sheet.addColorStop(1, near);
    // The furthest ground goes over into the picture's own.
    const mist = ctx.createLinearGradient(0, horizon, 0, horizon + 80);
    mist.addColorStop(0, `${far}00`);
    mist.addColorStop(1, far);
    const sharp = top > horizon + 1;
    ctx.fillStyle = sharp ? sheet : mist;
    ctx.fillRect(0, top, width, sharp ? bottom - top + 1 : 80);
    if (!sharp) {
      ctx.fillStyle = sheet;
      ctx.fillRect(0, top + 80, width, Math.max(0, bottom - top - 79));
      continue;
    }
    const picture = pictures[place];
    if (!picture?.complete || !picture.naturalWidth) continue;
    const view = viewOf(picture, big);
    const zoom = width / view.width;
    const tall = view.height * zoom;
    const verge = (VERGE[big ? "wide" : "phone"] * width) / (big ? 1280 : 390);
    ctx.globalAlpha = share(top, horizon, horizon + 40);
    ctx.drawImage(view, 0, top + verge - tall, width, tall);
    ctx.globalAlpha = 1;
  }

  // Then the road and what stands beside it, so it runs on past a skyline.
  for (const place of seen) {
    const { from, to } = route.places[place];
    const { edge } = lands[place];
    const here = <T extends Point>(all: T[]) =>
      all.filter(({ y }) => y >= from && y < to && shown(y));
    ctx.save();
    // Whatever nears the horizon fades with the ground it stands on.
    const pale = (y: number) =>
      share(see(hill, { x: 0, y }).y, horizon + 14, horizon + 84);
    for (const [slabs, tones, side, deep] of [
      [here(bed), [edge, edge, edge], edge, 0],
      [here(paths), STONES, STONE_SIDE, 2],
      [here(road), PLANKS, PLANK_SIDE, big ? 4.5 : 3.5],
    ] as const) {
      const order = slabs.toSorted((a, b) => b.y - a.y);
      for (const slab of order) {
        ctx.globalAlpha = pale(slab.y);
        drawSlabs(ctx, hill, [slab], [...tones], side, deep);
      }
    }
    for (const tree of here(trees).sort((a, b) => b.y - a.y)) {
      const at = see(hill, tree);
      const size = tree.tall * at.scale;
      ctx.globalAlpha = pale(tree.y);
      ctx.fillStyle = "rgb(60 84 100 / 0.14)";
      ctx.beginPath();
      ctx.ellipse(at.x, at.y, size * 0.28, size * 0.07, 0, 0, Math.PI * 2);
      ctx.fill();
      const picture = treePicture(tree.kind);
      if (!picture.complete) continue;
      const box = (size / 60) * TREE_BOX;
      ctx.drawImage(picture, at.x - box / 2, at.y - box, box, box);
    }
    ctx.restore();
  }
}
