/** The outline of someone not dressed yet, for a plan with nothing chosen. */
export function GhostFigure({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 240 560"
      role="img"
      aria-label="Nothing chosen yet"
      className={className}
    >
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="7"
        strokeLinejoin="round"
        strokeDasharray="16 12"
      >
        <ellipse cx="120" cy="52" rx="30" ry="36" />
        <path d="M82 118q38-18 76 0l22 150h-34l10 250h-36l-10-200-10 200H74l10-250H50z" />
      </g>
    </svg>
  );
}
