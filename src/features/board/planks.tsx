import { memo } from "react";
import styles from "./board.module.css";
import type { Board } from "./land";

/** From one plank to the next, along the path. */
const STEP = 13.5;
const TONES = ["#f0e1c8", "#ead8ba", "#f4e8d3"];

/**
 * The way itself: birch planks, sunk a little into the ground. Each carries
 * how far along it lies, so the ones behind her can be turned teal without
 * drawing the path again.
 */
export const Planks = memo(function Planks({ board }: { board: Board }) {
  const { path, length, width, height, sizes } = board;
  const across = sizes.path * 2;
  const line = path
    .filter((_, index) => index % 2 === 0)
    .map(
      ({ x, y }, index) =>
        `${index ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`,
    )
    .join("");

  const planks = [];
  let i = 0;
  for (let at = 6; at < length - 4; at += STEP) {
    while (path[i].at < at) i += 1;
    const point = path[i];
    const before = path[Math.max(0, i - 2)];
    const after = path[Math.min(path.length - 1, i + 2)];
    const turn =
      (Math.atan2(after.y - before.y, after.x - before.x) * 180) / Math.PI;
    planks.push({ at, x: point.x, y: point.y, turn: turn.toFixed(1) });
  }

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute top-0 left-0"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
    >
      <g fill="none" strokeLinejoin="round" strokeLinecap="round">
        <path d={line} className={styles.bank} strokeWidth={across + 16} />
        <path d={line} className={styles.groove} strokeWidth={across + 6} />
      </g>
      {planks.map(({ at, x, y, turn }, index) => (
        <g
          key={at}
          className={styles.plank}
          data-at={at}
          transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}
        >
          <rect
            className={styles.side}
            x="-5.4"
            y={-across / 2}
            width="10.8"
            height={across}
            rx="2.4"
            transform={`translate(0 3) rotate(${turn})`}
          />
          <g transform={`rotate(${turn})`}>
            <rect
              className={styles.face}
              x="-5.4"
              y={-across / 2}
              width="10.8"
              height={across}
              rx="2.4"
              fill={TONES[index % TONES.length]}
            />
            <path
              className={styles.grain}
              d={`M-1.8 ${-across * 0.36}v${across * 0.3}M2 ${across * 0.02}v${across * 0.34}`}
            />
          </g>
        </g>
      ))}
    </svg>
  );
});
