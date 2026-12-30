import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { RollingNumber } from "../motion";
import styles from "./day.module.css";
import { countLabel } from "./labels";

/** Above this many things a mark each would be too thin to see. */
const MOST_MARKS = 24;

/**
 * The one count on a packing screen: how many are left, one mark for each
 * thing, and how many are in. A mark turns teal as its thing goes in.
 */
export function PackCount({
  packed,
  total,
  bagless = 0,
  allIn = "All packed",
  where,
  className,
}: {
  packed: number;
  total: number;
  /** Things beside it that are in no bag, so it never says all is packed. */
  bagless?: number;
  /** What it says once everything is in. */
  allIn?: ReactNode;
  /** Which trip the ticks are for, when it is the way home: "to go home". */
  where?: string;
  className?: string;
}) {
  const left = Math.max(0, total - packed);
  const waits = left === 0 && bagless > 0;
  return (
    <div
      className={cn(styles.packCount, className)}
      data-home={where ? "" : undefined}
    >
      <span className="sr-only">
        {countLabel(packed, total, where)}
        {waits && `, ${bagless} without a bag`}
      </span>
      <span className={styles.packLeft} aria-hidden>
        {waits && (
          <>
            <RollingNumber value={bagless} /> without a bag
          </>
        )}
        {!waits && total <= 0 && "Nothing to pack yet"}
        {!waits && total > 0 && left === 0 && allIn}
        {left > 0 && (
          <>
            <RollingNumber value={left} /> to pack
          </>
        )}
      </span>
      {total > 0 && (
        <>
          <Marks packed={packed} total={total} />
          <span className={styles.packIn} aria-hidden>
            <RollingNumber value={packed} /> of {total}
            {where && ` ${where}`}
          </span>
        </>
      )}
    </div>
  );
}

function Marks({ packed, total }: { packed: number; total: number }) {
  if (total > MOST_MARKS) {
    return (
      <span className={styles.marks} data-line="" aria-hidden>
        <span data-in="" style={{ width: `${(packed / total) * 100}%` }} />
      </span>
    );
  }
  return (
    <span className={styles.marks} aria-hidden>
      {Array.from({ length: total }, (_, at) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a mark is its place in the line, nothing else
        <span key={at} data-in={at < packed ? "" : undefined} />
      ))}
    </span>
  );
}
