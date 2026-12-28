import { Hourglass } from "lucide-react";
import { formatDrive } from "@/features/travel/timing";

/**
 * The time between one leg arriving and the next one leaving, as a line
 * between the two. A next leg that leaves before the first gets in is said
 * plainly, since that is a plan that cannot work.
 */
export function WaitRow({ minutes }: { minutes: number }) {
  const missed = minutes < 0;
  return (
    <p
      className={`as-typed flex items-center gap-2 border-l-2 border-dashed py-1 pl-3 text-sm ${
        missed
          ? "border-destructive/50 font-medium text-destructive"
          : "border-line text-muted-foreground"
      }`}
    >
      <Hourglass className="size-4 shrink-0" aria-hidden />
      {missed
        ? `The next one leaves ${formatDrive(-minutes)} before this one arrives`
        : minutes === 0
          ? "No wait: the next one leaves as this one arrives"
          : `${formatDrive(minutes)} to wait between the two`}
    </p>
  );
}
