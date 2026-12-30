"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import styles from "./room.module.css";

/**
 * Whether something came true while it was being looked at. What was so on
 * arrival is no news.
 */
export function useCameTrue(is: boolean): boolean {
  const [was, setWas] = useState(is);
  const [came, setCame] = useState(false);
  if (is !== was) {
    setWas(is);
    setCame(is);
  }
  return came;
}

/** A bag that is done: "All 15 in", with a small burst as the last goes in. */
export function AllIn({ total, isNew }: { total: number; isNew: boolean }) {
  return (
    <span className={cn(styles.allIn, isNew && "motion-safe:animate-hop")}>
      <Check className="size-[1em] shrink-0" strokeWidth={3.5} aria-hidden />
      All {total} in
      {isNew && <span className={styles.burst} aria-hidden />}
    </span>
  );
}
