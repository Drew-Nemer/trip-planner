import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const WIDTHS = ["w-3/5", "w-2/5", "w-1/2", "w-2/3", "w-1/3"];

/**
 * What a list shows while it loads: gray shapes the size of the rows that
 * are coming, so nothing jumps when they arrive. The page's real title and
 * toolbar are already there above it. Never a spinner filling the screen.
 */
export function SkeletonRows({
  rows = 4,
  lead = "check",
  label = "Loading",
  className,
}: {
  rows?: number;
  /** What each real row starts with: a round check, an icon tile, or nothing. */
  lead?: "check" | "icon" | "none";
  /** Read out once to a screen reader: "Loading the packing list". */
  label?: string;
  className?: string;
}) {
  return (
    <output
      aria-label={label}
      className={cn("block divide-y divide-border", className)}
    >
      {Array.from({ length: rows }, (_, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: identical placeholders that never reorder
        <div key={index} className="flex min-h-14 items-center gap-3 py-2.5">
          {lead === "check" && <Skeleton className="size-6 rounded-full" />}
          {lead === "icon" && <Skeleton className="size-9 rounded-xl" />}
          <div className="flex-1 space-y-2">
            <Skeleton
              className={cn("h-3.5 rounded", WIDTHS[index % WIDTHS.length])}
            />
            <Skeleton className="h-3 w-1/4 rounded" />
          </div>
        </div>
      ))}
    </output>
  );
}

/** The gray stand-in for a group's heading above its rows. */
export function SkeletonHeading({ className }: { className?: string }) {
  return <Skeleton aria-hidden className={cn("h-3 w-28 rounded", className)} />;
}
