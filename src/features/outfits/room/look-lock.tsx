"use client";

import { type ReactNode, useEffect, useState } from "react";
import { frost, Padlock } from "@/components/kit/day";
import { useRoom } from "./dressing";
import styles from "./look-lock.module.css";

/** How long the lock says why nothing changed, in milliseconds. */
const STAYS = 2600;

/**
 * The lock on a look, a brass padlock that stands beside her feet. She closes
 * it when the look is ready, and it closes by itself once every piece is
 * packed. While it is closed nothing goes on or comes off; whoever tries sees
 * it rattle and say so. It is the only lock on the page, and a tap opens it
 * again. Place it with `className` and say how large it is with `--lock`.
 */
export function LookLock({ className }: { className?: string }) {
  const { locked, toggleLock, refused, bare } = useRoom();
  const [saying, setSaying] = useState(false);
  useEffect(() => {
    if (refused === 0) return;
    setSaying(true);
    const timer = setTimeout(() => setSaying(false), STAYS);
    return () => clearTimeout(timer);
  }, [refused]);

  // Nothing on her yet is nothing to keep.
  if (bare && !locked) return null;
  return (
    <div className={className}>
      <div className="relative">
        <button
          type="button"
          aria-label={locked ? "Unlock this outfit" : "Lock this outfit"}
          title={
            locked ? "Unlock it to change the outfit" : "Lock it, it’s ready"
          }
          className={`press ${styles.lock}`}
          onClick={toggleLock}
        >
          <Padlock closed={locked} tugs={refused} className={styles.brass} />
        </button>
        {saying && locked && (
          <output className={`${frost("words")} ${styles.why}`}>
            Tap the lock to change it
          </output>
        )}
      </div>
    </div>
  );
}

/**
 * Stands where the closet or the piece's bar was while the look is locked,
 * once there is something to do: pack the missing piece she tapped, or what
 * comes as `children`.
 */
export function LockedBar({
  className,
  children,
}: {
  className?: string;
  /** What else can be done, after it. */
  children?: ReactNode;
}) {
  const { locked, chosen, pack } = useRoom();
  if (!locked || !(chosen || children)) return null;
  return (
    <div className={`${frost("tile")} ${styles.bar} ${className ?? ""}`}>
      {chosen && (
        <>
          <span className="min-w-0 truncate pl-3 text-base font-extrabold">
            {chosen.name}
          </span>
          <button
            type="button"
            className="press h-10 shrink-0 cursor-pointer rounded-xl bg-white/90 px-3.5 text-[15px] font-bold"
            onClick={() => pack([chosen.id], true)}
          >
            Pack it
          </button>
        </>
      )}
      {children}
    </div>
  );
}
