import type { Look } from "@/features/navigation/trip-views";

const HOURS = [9, 17, 25, 33];

/** Columns of days with plans in them: how many there are tells them apart. */
function Columns({ blocks }: { blocks: [number, number, number, number][] }) {
  return (
    <>
      {HOURS.map((y) => (
        <path key={y} d={`M4 ${y}H52`} stroke="currentColor" opacity={0.18} />
      ))}
      {blocks.map(([x, y, width, height], index) => (
        <rect
          key={`${x}-${y}`}
          x={x}
          y={y}
          width={width}
          height={height}
          rx={2}
          fill="currentColor"
          opacity={index % 3 === 1 ? 0.4 : 0.8}
        />
      ))}
    </>
  );
}

const PICTURES: Record<Look, React.ReactNode> = {
  path: (
    <>
      <path
        d="M8 34H38a7 7 0 0 0 0-14H18a6 6 0 0 1 0-12H48"
        fill="none"
        stroke="currentColor"
        strokeWidth={5}
        strokeLinecap="round"
        opacity={0.28}
      />
      <g fill="currentColor">
        <circle cx={8} cy={34} r={3.5} />
        <circle cx={28} cy={34} r={2.5} />
        <circle cx={30} cy={20} r={2.5} />
        <circle cx={26} cy={8} r={2.5} />
        <path d="M46 2a5 5 0 0 1 5 5c0 3.4-5 8-5 8s-5-4.6-5-8a5 5 0 0 1 5-5Z" />
      </g>
    </>
  ),
  calendar: (
    <Columns
      blocks={[
        [4, 6, 5.5, 10],
        [11, 13, 5.5, 14],
        [18, 6, 5.5, 8],
        [25, 18, 5.5, 14],
        [32, 9, 5.5, 9],
        [39, 6, 5.5, 14],
        [46, 22, 5.5, 12],
      ]}
    />
  ),
};

/** A tiny drawing of a layout, so a view is picked by what it looks like. */
export function ViewPicture({
  view,
  className,
}: {
  view: Look;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 56 42" className={className} aria-hidden="true">
      {PICTURES[view]}
    </svg>
  );
}
