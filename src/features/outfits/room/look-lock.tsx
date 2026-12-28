"use client";

import { type ReactNode, useEffect, useState } from "react";
import { frost } from "@/components/kit/day";
import { cn } from "@/lib/utils";
import { useRoom } from "./dressing";
import styles from "./look-lock.module.css";
import { LOCK } from "./pictures";

/** How long the lock says why nothing changed, in milliseconds. */
const STAYS = 2600;

/**
 * The lock on a look, a brass padlock that stands beside her feet. She closes
 * it when the look is ready, and it closes by itself once every piece is
 * packed. While it is closed nothing goes on or comes off; whoever tries sees
 * it rattle and say so. Place it with `className` and say how large it is
 * with `--lock`.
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
          aria-pressed={locked}
          aria-label="Lock this look"
          title={locked ? "Open it to change the look" : "Lock it, it’s ready"}
          className={`press ${styles.lock}`}
          onClick={toggleLock}
        >
          {/* biome-ignore lint/performance/noImgElement: a small drawing, sized by the room */}
          <img
            // A new one each time, so it rattles each time.
            key={`${locked}-${refused}`}
            src={locked ? LOCK.closed : LOCK.open}
            alt=""
            data-open={locked ? undefined : ""}
            className={cn(refused > 0 && locked && styles.rattle)}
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

/**
 * Stands where the closet or the piece's bar was while the look is locked.
 * A piece that is still missing can be packed here too, once it is tapped.
 */
export function Unlock({ className }: { className?: string }) {
  const { locked, toggleLock, chosen, pack } = useRoom();
  if (!locked) return null;
  let missing: ReactNode = null;
  if (chosen) {
    missing = (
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
    );
  }
  return (
    <div className={`${frost("tile")} ${styles.unlock} ${className ?? ""}`}>
      {missing}
      <button
        type="button"
        className="press inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 px-3.5 text-[15.5px] font-extrabold"
        onClick={toggleLock}
      >
        {/* biome-ignore lint/performance/noImgElement: a small drawing of ours */}
        <img src={LOCK.open} alt="" className="h-7 w-auto" />
        Unlock
      </button>
    </div>
  );
}
