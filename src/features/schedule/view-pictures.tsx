import type { View } from "@/features/navigation/trip-views";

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

const PICTURES: Record<View, React.ReactNode> = {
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
  bookings: (
    <>
      <path
        d="M9 5H47a4 4 0 0 1 4 4v4a5 5 0 0 0 0 10v10a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V23a5 5 0 0 0 0-10V9a4 4 0 0 1 4-4Z"
        transform="translate(0 3)"
        fill="currentColor"
        opacity={0.28}
      />
      <g stroke="currentColor" strokeLinecap="round" fill="none">
        <path d="M14 16H29M14 24H25M14 31H27" strokeWidth={3.5} />
        <path d="M38 12V36" strokeWidth={2.5} strokeDasharray="1 5" />
      </g>
    </>
  ),
};

/** A tiny drawing of a layout, so a view is picked by what it looks like. */
export function ViewPicture({
  view,
  className,
}: {
  view: View;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 56 42" className={className} aria-hidden="true">
      {PICTURES[view]}
    </svg>
  );
}
