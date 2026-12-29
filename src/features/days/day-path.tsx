import { memo } from "react";
import { DAY, indexAt, type PathPoint, SKY } from "./land";

/** From one plank to the next, and how much of that is plank, in widths. */
const STEP = 0.62;
const LONG = 0.5;
const TONES = ["#f0e1c8", "#ead8ba", "#f4e8d3"];
/** The part of the scene the drawing covers: from the sky to under her feet. */
export const PATH_HEIGHT = 700 - SKY;

const round = (value: number) => Math.round(value * 10) / 10;

/** A strip of the path from one point to another, this far to either side. */
function strip(points: PathPoint[], half: number, down = 0): string {
  const side = (way: number) =>
    points.map(
      ({ x, y, wide, nx, ny }) =>
        `${round(x + nx * half * way)} ${round(y + ny * half * way + down * wide)}`,
    );
  return `M${side(1).join("L")}L${side(-1).reverse().join("L")}Z`;
}

const every = (points: PathPoint[], step: number) =>
  points.filter((_, i) => i % step === 0 || i === points.length - 1);

/** The path as shapes, one set for each day, so days far off can wait. */
export function drawPath(path: PathPoint[], days: number) {
  const drawn = Array.from({ length: days }, (_, day) => {
    const from = day * DAY;
    const points = path.filter(
      ({ x }) =>
        x > from - (day === 0 ? 200 : 3) &&
        x < from + DAY + (day === days - 1 ? 200 : 3),
    );
    // The way out of one day and back into it would join up as one shape.
    return { bank: every(points, 4), planks: [] as PathPoint[][] };
  });

  const length = path[path.length - 1].at;
  for (let at = 0.1; at < length - LONG; at += STEP) {
    const first = indexAt(path, at);
    const last = indexAt(path, at + LONG);
    const middle = path[(first + last) >> 1];
    const day = Math.max(0, Math.min(days - 1, Math.floor(middle.x / DAY)));
    drawn[day].planks.push(
      [0, 1, 2, 3].map(
        (part) => path[Math.round(first + ((last - first) * part) / 3)],
      ),
    );
  }
  for (const { planks } of drawn) planks.sort((a, b) => a[0].y - b[0].y);
  return drawn;
}

/** One day's stretch of the path: planks lying in the ground, back to front. */
export const DayPath = memo(function DayPath({
  drawn: { bank, planks },
  day,
  edge,
}: {
  drawn: ReturnType<typeof drawPath>[number];
  /** Which one of the trip's days this is, counted from nought. */
  day: number;
  /** The color of the ground right beside it, lighter first. */
  edge: readonly [string, string];
}) {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
      viewBox={`${day * DAY} ${SKY} ${DAY} ${PATH_HEIGHT}`}
      preserveAspectRatio="none"
    >
      <path d={strip(bank, 0.62)} fill={edge[0]} />
      <path d={strip(bank, 0.54)} fill={edge[1]} />
      {planks.map((plank, index) => {
        const thick = round(plank[0].wide * 0.05);
        const tone = TONES[index % TONES.length];
        const [a, b] = [plank[0], plank[3]];
        return (
          <g key={a.at} strokeLinejoin="round" strokeWidth={thick}>
            <path
              d={strip(plank, 0.44, 0.05)}
              fill="#8a6a4c"
              stroke="#8a6a4c"
            />
            <path d={strip(plank, 0.44, -0.02)} fill={tone} stroke={tone} />
            <path
              d={[-0.26, 0.05, 0.3]
                .map(
                  (f) =>
                    `M${round(a.x + a.nx * f)} ${round(a.y + a.ny * f)}L${round(b.x + b.nx * (f + 0.03))} ${round(b.y + b.ny * (f + 0.03))}`,
                )
                .join("")}
              stroke="#a0784a"
              strokeOpacity={0.3}
              strokeWidth={round(Math.max(0.4, a.wide * 0.012))}
              fill="none"
            />
          </g>
        );
      })}
    </svg>
  );
});
