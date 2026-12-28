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
  where,
  className,
}: {
  packed: number;
  total: number;
  /** Which trip the ticks are for, when it is the way home: "to go home". */
  where?: string;
  className?: string;
}) {
  const left = Math.max(0, total - packed);
  return (
    <div className={cn(styles.packCount, className)}>
      <span className="sr-only">{countLabel(packed, total, where)}</span>
      <span className={styles.packLeft} aria-hidden>
        {total <= 0 && "Nothing to pack yet"}
        {total > 0 && left === 0 && "All packed"}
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
