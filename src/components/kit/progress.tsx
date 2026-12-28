import { Check } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { progressLabel, progressShare } from "./count";

/**
 * How far along a page's main job is: words, then one thin line drawn on
 * the page. Teal, because teal means done. One per screen. Where there is
 * no room for a line (a tab, a heading), use `ProgressRing`, and never both
 * for the same number.
 *
 * With nothing to count it draws nothing: the list's own empty state says
 * what to do, and an empty line beside it would only be noise.
 */
export function ProgressBar({
  done,
  total,
  word = "done",
  className,
}: {
  done: number;
  total: number;
  /** The word after the numbers: "packed", "planned", "dressed". */
  word?: string;
  className?: string;
}) {
  if (total <= 0) return null;
  const label = progressLabel(done, total, word);
  const complete = done >= total;
  return (
    <div className={cn("w-full", className)}>
      <p
        className={cn(
          "mb-1.5 flex items-center gap-1.5 font-semibold",
          complete && "text-brand",
        )}
      >
        {complete && <Check className="size-4" strokeWidth={3} aria-hidden />}
        {label}
      </p>
      <Progress
        aria-label={label}
        value={progressShare(done, total) * 100}
        className="h-1.5 bg-secondary [&>[data-slot=progress-indicator]]:rounded-full [&>[data-slot=progress-indicator]]:bg-brand [&>[data-slot=progress-indicator]]:duration-300"
      />
    </div>
  );
}

/**
 * The same fact where space is tight: on a bag's heading, beside a day, on
 * the Packing tab. A ring that fills, and becomes a tick when all is done.
 */
export function ProgressRing({
  done,
  total,
  word = "done",
  size = 20,
  className,
}: {
  done: number;
  total: number;
  word?: string;
  /** Width and height in pixels. 20 sits well beside a line of text. */
  size?: number;
  className?: string;
}) {
  if (total <= 0) return null;
  const share = progressShare(done, total);
  const complete = done >= total;
  // A circle of radius 8 in a 20-unit box has a rim just over 50 units long.
  const rim = 2 * Math.PI * 8;
  return (
    <svg
      role="img"
      aria-label={progressLabel(done, total, word)}
      viewBox="0 0 20 20"
      width={size}
      height={size}
      className={cn("shrink-0 -rotate-90", className)}
    >
      <circle
        cx="10"
        cy="10"
        r="8"
        fill={complete ? "var(--brand)" : "none"}
        stroke="var(--secondary)"
        strokeWidth="3"
      />
      {share > 0 && (
        <circle
          cx="10"
          cy="10"
          r="8"
          fill="none"
          stroke="var(--brand)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={`${share * rim} ${rim}`}
          className="transition-[stroke-dasharray] duration-300"
        />
      )}
      {complete && (
        <path
          d="M6.2 10.3l2.6 2.5 5-5.4"
          fill="none"
          stroke="var(--brand-foreground)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="origin-center rotate-90"
        />
      )}
    </svg>
  );
}
