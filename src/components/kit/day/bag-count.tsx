import { Check } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { RollingNumber } from "../motion";
import styles from "./day.module.css";
import { frost } from "./frost";
import { bagLabel } from "./labels";
import { BAGS } from "./pictures";

/**
 * A bag standing on the scene, with how much is in it. The count rolls
 * when something goes in, and turns teal when everything has.
 *
 * Put it in a `DropTarget takes="in"` to drop pieces on it: the bag rises
 * while one is above it, and gives when it goes in. A tap on the bag opens the packing list, so nothing depends on
 * dragging.
 */
export function BagCount({
  packed,
  total,
  bag = "suitcase",
  name,
  href,
  onClick,
  className,
}: {
  packed: number;
  total: number;
  /** Which bag is drawn. */
  bag?: keyof typeof BAGS;
  /** The bag's own name, where more than one stands there: "Tote". */
  name?: string;
  href?: string;
  onClick?: () => void;
  className?: string;
}) {
  const picture = BAGS[bag];
  const full = total > 0 && packed >= total;
  const inside = (
    <>
      {/* biome-ignore lint/performance/noImgElement: small drawings that ship with the app */}
      <img
        src={picture.src}
        alt=""
        width={picture.width}
        height={picture.height}
        draggable={false}
      />
      <span
        className={cn(frost("words"), styles.count)}
        data-full={full ? "" : undefined}
        aria-hidden
      >
        {full && <Check className="size-3.5" strokeWidth={3.5} />}
        {name}
        {total > 0 ? (
          <span className={cn(name && !full && "text-muted-foreground")}>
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
    // Where packed pieces fly to: `flyIntoBag`.
    "data-bag": "",
    "aria-label": bagLabel(packed, total, name),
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
