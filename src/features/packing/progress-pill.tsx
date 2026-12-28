import { Check, X } from "lucide-react";
import Link from "next/link";

const RADIUS = 9;
const AROUND = 2 * Math.PI * RADIUS;

/**
 * How much is packed, floating at the foot of the screen where a thumb
 * reaches it, so the top of the page is left for the list. A tap narrows the
 * list to what is still out, and a second tap shows everything again.
 */
export function ProgressPill({
  packed,
  total,
  goingHome = false,
  narrowed,
  href,
}: {
  packed: number;
  total: number;
  /** These are the ticks for the way home, and the count says so. */
  goingHome?: boolean;
  /** The list is already narrowed to what is left. */
  narrowed: boolean;
  /** Where a tap goes: what is left, or back to everything. */
  href: string;
}) {
  const left = total - packed;
  const done = left === 0;
  const packedFor = goingHome ? "packed to go home" : "packed";
  if (narrowed) {
    return (
      <Link
        href={href}
        replace
        scroll={false}
        aria-label={`${left} left to pack. Show everything`}
        className="pointer-events-auto inline-flex min-h-11 items-center gap-2 rounded-full bg-foreground py-1.5 pr-3 pl-4 text-sm font-medium text-background shadow-lg"
      >
        {done ? "Nothing left to pack" : `${left} left to pack`}
        <X className="size-4 opacity-70" aria-hidden />
      </Link>
    );
  }
  return (
    <Link
      href={href}
      replace
      scroll={false}
      aria-label={
        done
          ? `All ${packedFor}`
          : `${packed} of ${total} ${packedFor}. Show what is left`
      }
      className="glass-strong pointer-events-auto inline-flex min-h-11 items-center gap-2 rounded-full py-1.5 pr-4 pl-2.5 text-sm font-medium shadow-lg"
    >
      {done ? (
        <span className="grid size-6 place-items-center rounded-full bg-brand text-brand-foreground">
          <Check className="size-4" strokeWidth={3} aria-hidden />
        </span>
      ) : (
        <svg
          viewBox="0 0 24 24"
          className="size-6 -rotate-90"
          aria-hidden="true"
        >
          <circle
            cx="12"
            cy="12"
            r={RADIUS}
            fill="none"
            strokeWidth="3"
            className="stroke-secondary"
          />
          <circle
            cx="12"
            cy="12"
            r={RADIUS}
            fill="none"
            strokeWidth="3"
            strokeLinecap="round"
            className="stroke-brand transition-[stroke-dashoffset]"
            strokeDasharray={AROUND}
            strokeDashoffset={AROUND * (1 - packed / total)}
          />
        </svg>
      )}
      {done ? `All ${packedFor}` : `${packed} of ${total} ${packedFor}`}
    </Link>
  );
}
