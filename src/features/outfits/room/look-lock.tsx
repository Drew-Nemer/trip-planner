"use client";

import { Lock, LockOpen } from "lucide-react";
import { useEffect, useState } from "react";
import { frost } from "@/components/kit/day";
import { cn } from "@/lib/utils";
import { useRoom } from "./dressing";
import styles from "./look-lock.module.css";

/** How long the lock says why nothing changed, in milliseconds. */
const STAYS = 2600;

/**
 * The lock on a look. She closes it when the look is ready, and it closes by
 * itself once every piece is packed. While it is closed nothing goes on or
 * comes off; whoever tries sees the lock rattle and say so.
 */
export function LookLock({ className }: { className?: string }) {
  const { locked, toggleLock, refused, on } = useRoom();
  const [saying, setSaying] = useState(false);
  useEffect(() => {
    if (refused === 0) return;
    setSaying(true);
    const timer = setTimeout(() => setSaying(false), STAYS);
    return () => clearTimeout(timer);
  }, [refused]);

  // Nothing on her yet is nothing to keep.
  if (on.length === 0 && !locked) return null;
  const Icon = locked ? Lock : LockOpen;
  return (
    <div className={className}>
      <div className="relative">
        <button
          type="button"
          aria-pressed={locked}
          aria-label="Lock this look"
          title={locked ? "Open it to change the look" : "Lock it, it’s ready"}
          className={`press ${locked ? "" : frost("button")} ${styles.lock}`}
          onClick={toggleLock}
        >
          <Icon
            // A new icon each time, so it rattles each time.
            key={`${locked}-${refused}`}
            className={cn(
              "size-[21px]",
              refused > 0 && locked && styles.rattle,
            )}
            strokeWidth={2.2}
            aria-hidden
          />
        </button>
        {saying && locked && (
          <output className={`${frost("words")} ${styles.why}`}>
            Open the lock to change it
          </output>
        )}
      </div>
    </div>
  );
}
