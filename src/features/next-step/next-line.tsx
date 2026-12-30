"use client";

import { ArrowRight, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { toast } from "@/components/kit/toast-store";
import { OBJECTS } from "@/features/pictures/set";
import { cn } from "@/lib/utils";
import type { PackLine } from "./lines";
import styles from "./next-line.module.css";
import { skipStep, useSkipped } from "./skipped";

const STEP = "pack";
const never = () => () => {};

/**
 * One line at the top of a trip that leads from its plans into packing. The
 * whole line goes there. The cross puts it away for this trip, and with
 * something on the list it is gone by itself.
 */
export function NextLine({
  tripId,
  next: { title, line, href },
  overScene = false,
}: {
  tripId: string;
  next: PackLine;
  overScene?: boolean;
}) {
  const skipped = useSkipped(tripId);
  // The server can't know what was put away on this phone.
  const isHere = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  if (!isHere || skipped.includes(STEP)) return null;

  return (
    <aside
      aria-label="What’s next"
      data-next-line
      className={cn("glass", styles.card, overScene && styles.over)}
    >
      <Link href={href} className={cn("press", styles.face)}>
        <Image
          src={OBJECTS.suitcase}
          alt=""
          unoptimized
          draggable={false}
          className={styles.picture}
        />
        <span className={styles.words}>
          <strong>{title}</strong> <span className="as-typed">{line}</span>
        </span>
        <span aria-hidden className={styles.go}>
          <ArrowRight />
        </span>
      </Link>
      <button
        type="button"
        aria-label="Not now"
        className={cn("press", styles.close)}
        onClick={() => {
          const undo = skipStep(tripId, STEP);
          toast("Packing is in the bar whenever you like", {
            action: { label: "Undo", onClick: undo },
          });
        }}
      >
        <X aria-hidden />
      </button>
    </aside>
  );
}
