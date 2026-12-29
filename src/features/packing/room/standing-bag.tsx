import { frost } from "@/components/kit/day";
import { RollingNumber } from "@/components/kit/motion";
import type { Bag } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { BagPicture } from "./bag-picture";
import styles from "./room.module.css";

/**
 * A bag standing on the bed in its own color, with its name, how much is in
 * it and whose it is. A tap opens it.
 */
export function StandingBag({
  bag,
  packed,
  total,
  owner,
  height,
  onClick,
}: {
  bag: Bag;
  packed: number;
  total: number;
  /** Whose it is, where bags of several people stand together. */
  owner?: string;
  height: number;
  onClick: () => void;
}) {
  const inside =
    total === 0
      ? "nothing in it yet"
      : packed === total
        ? `all ${total} packed`
        : `${packed} of ${total} packed`;
  return (
    <button
      type="button"
      // Where packed things fly to: `flyIntoBag`.
      data-bag
      className={styles.standingBag}
      aria-label={[bag.name, owner, inside].filter(Boolean).join(", ")}
      onClick={onClick}
    >
      <BagPicture bag={bag} height={height} />
      <span className={cn(frost("words"), styles.standingName)} aria-hidden>
        <span className="flex max-w-full items-baseline gap-1.5">
          <span className="as-typed min-w-0 truncate">{bag.name}</span>
          <span className="shrink-0 text-muted-foreground">
            {total === 0 ? (
              "Empty"
            ) : (
              <>
                <RollingNumber value={packed} /> of {total}
              </>
            )}
          </span>
        </span>
        {owner && <span className={styles.standingOwner}>{owner}</span>}
      </span>
    </button>
  );
}
