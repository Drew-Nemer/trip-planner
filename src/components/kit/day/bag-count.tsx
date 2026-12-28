import { Check } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { RollingNumber } from "../motion";
import styles from "./day.module.css";
import { frost } from "./frost";
import { bagLabel } from "./labels";
import { SUITCASE } from "./pictures";

/**
 * The suitcase standing on the scene, with how much is in it. The count rolls
 * when something goes in, and turns teal when everything has.
 *
 * Put it in a `DropTarget` to drop pieces on it: the suitcase rises while one
 * is above it. A tap on the bag opens the packing list, so nothing depends on
 * dragging.
 */
export function BagCount({
  packed,
  total,
  href,
  onClick,
  className,
}: {
  packed: number;
  total: number;
  href?: string;
  onClick?: () => void;
  className?: string;
}) {
  const full = total > 0 && packed >= total;
  const inside = (
    <>
      {/* biome-ignore lint/performance/noImgElement: one small drawing that ships with the app */}
      <img src={SUITCASE} alt="" width={162} height={126} draggable={false} />
      <span
        className={cn(frost("words"), styles.count)}
        data-full={full ? "" : undefined}
        aria-hidden
      >
        {full && <Check className="size-3.5" strokeWidth={3.5} />}
        {total > 0 ? (
          <span>
            <RollingNumber value={packed} /> of {total}
          </span>
        ) : (
          "Empty"
        )}
      </span>
    </>
  );
  const shared = {
    className: cn(styles.bag, className),
    "aria-label": bagLabel(packed, total),
  };
  if (href) {
    return (
      <Link {...shared} href={href}>
        {inside}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button {...shared} type="button" onClick={onClick}>
        {inside}
      </button>
    );
  }
  return (
    <span {...shared} role="img">
      {inside}
    </span>
  );
}
