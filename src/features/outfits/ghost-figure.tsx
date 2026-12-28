/** The outline of someone not dressed yet, for a plan with nothing chosen. */
export function GhostFigure({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 80 182"
      role="img"
      aria-label="Nothing chosen yet"
      className={className}
    >
      <g
        fill="rgb(255 255 255 / 0.34)"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
        strokeDasharray="4.5 4"
      >
        <path d="M40 4c6 0 10 5 10 12s-4 13-10 13-10-6-10-13S34 4 40 4z" />
        <path d="M35 33h10l13 5c3 1 4 3 5 7l6 45-6 1-9-36-1 25 2 24-4 34-2 38h-8l-1-60-1 60h-8l-2-38-4-34 2-24-1-25-9 36-6-1 6-45c1-4 2-6 5-7z" />
      </g>
    </svg>
  );
}
