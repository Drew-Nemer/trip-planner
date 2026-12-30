import { frost } from "@/components/kit/day";
import { DragPiece, RollingNumber } from "@/components/kit/motion";
import type { Bag } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { SMALL_BAG } from "../drop";
import { usePacking } from "../selection";
import { AllIn, useCameTrue } from "./all-in";
import { BagPicture, standingHeight } from "./bag-picture";
import styles from "./room.module.css";

/**
 * A bag standing on the bed in its own color, with its name, how much is in
 * it and whose it is. A tap opens it, or answers "Which bag?" while that is
 * asked.
 */
export function StandingBag({
  bag,
  packed,
  total,
  done,
  owner,
  height,
  aimed = false,
  movable = false,
  onClick,
}: {
  bag: Bag;
  packed: number;
  total: number;
  /** Nothing is left for it: see `isDone`. */
  done: boolean;
  /** Whose it is, where bags of several people stand together. */
  owner?: string;
  /** How high a carry-on stands here, in pixels. */
  height: number;
  /** What is being typed goes in here. */
  aimed?: boolean;
  /** It can be carried into another bag. */
  movable?: boolean;
  onClick: () => void;
}) {
  const { asking, answer } = usePacking();
  const isNew = useCameTrue(done);
  const onTap = asking ? () => answer(bag.id) : onClick;
  const inside =
    total === 0
      ? "nothing in it yet"
      : packed === total
        ? `all ${total} packed`
        : `${packed} of ${total} packed`;
  const shared = {
    // Where packed things fly to: `flyIntoBag`.
    "data-bag": "",
    "data-tour": "bag",
    "data-aimed": aimed ? "" : undefined,
    className: styles.standingBag,
    "aria-label": [bag.name, owner, inside].filter(Boolean).join(", "),
  };
  const looks = (
    <>
      <BagPicture
        bag={bag}
        height={standingHeight(bag.kind, height)}
        isEmpty={packed === 0}
      />
      <span className={cn(frost("words"), styles.standingName)} aria-hidden>
        <span className="as-typed max-w-full truncate">{bag.name}</span>
        <span className={styles.standingCount}>
          {total === 0 ? (
            "Empty"
          ) : done ? (
            <AllIn total={total} isNew={isNew} />
          ) : (
            <>
              <RollingNumber value={packed} /> of {total}
            </>
          )}
          {owner && bag.person_id && ` · ${owner}`}
        </span>
      </span>
    </>
  );
  return movable ? (
    <DragPiece
      {...shared}
      id={bag.id}
      type={SMALL_BAG}
      lift="hold"
      onActivate={onTap}
    >
      {looks}
    </DragPiece>
  ) : (
    <button {...shared} type="button" onClick={onTap}>
      {looks}
    </button>
  );
}
