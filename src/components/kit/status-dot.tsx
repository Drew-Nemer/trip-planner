import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Where one thing stands. Teal and red keep the meaning they have across
 * the app: teal is done, packed or happening now, red is still to do.
 */
export type Standing = "done" | "now" | "todo" | "idle" | "maybe";

const LOOK: Record<Standing, string> = {
  done: "bg-brand",
  // A still halo, not a pulse: nothing in the app moves to get attention.
  now: "bg-brand shadow-[0_0_0_3px_var(--brand-soft)]",
  todo: "bg-hot",
  idle: "bg-muted-foreground/45",
  maybe: "border-[1.5px] border-dashed border-muted-foreground",
};

/**
 * The dot by itself, for a tight spot such as the corner of an icon. It
 * still needs its meaning in words, which a screen reader reads out.
 */
export function StatusDot({
  standing,
  label,
  className,
}: {
  standing: Standing;
  /** The meaning in words: "Packed", "2 left to pack". */
  label: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "relative inline-block size-2 shrink-0 rounded-full",
        LOOK[standing],
        className,
      )}
    >
      <span className="sr-only">{label}</span>
    </span>
  );
}

/** A dot with its word beside it, which is how it should usually appear. */
export function Status({
  standing,
  children,
  className,
}: {
  standing: Standing;
  /** The word or two that say it: "Booked", "Maybe", "Now". */
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-sm text-foreground",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "inline-block size-2 shrink-0 rounded-full",
          LOOK[standing],
        )}
      />
      {children}
    </span>
  );
}
