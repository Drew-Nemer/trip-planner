"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./day.module.css";
import { lookLabel } from "./labels";
import { Tick, ToPack } from "./marks";

/** The looks a bag holds, side by side. More than fit slide sideways. */
export function LookRow({
  label = "Looks in this bag",
  children,
  className,
}: {
  label?: string;
  /** `LookCard`s. */
  children: ReactNode;
  className?: string;
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset is for form fields, and these are cards
    <div
      role="group"
      aria-label={label}
      className={cn(styles.looks, className)}
    >
      {children}
    </div>
  );
}

/**
 * One look, small: the figure in it and its name. A teal tick when every piece
 * is packed, a red tag with how many are not. A tap shows only its things.
 */
export function LookCard({
  name,
  toPack,
  chosen,
  href,
  onClick,
  children,
  className,
}: {
  /** "Dinner". */
  name: string;
  /** Pieces of this look not packed yet, whichever bag they go in. */
  toPack: number;
  /** Only this look's things are showing. */
  chosen?: boolean;
  href?: string;
  onClick?: () => void;
  /** The figure, from the top of the head: what does not fit is cut below. */
  children: ReactNode;
  className?: string;
}) {
  const inside = (
    <>
      <span className={styles.lookPicture} aria-hidden>
        {children}
      </span>
      <span className={styles.lookName}>{name}</span>
      {toPack > 0 ? <ToPack count={toPack} /> : <Tick />}
    </>
  );
  const shared = {
    className: cn(styles.look, className),
    "data-chosen": chosen ? "" : undefined,
    "aria-label": lookLabel(name, toPack),
  };
  if (href) {
    return (
      <Link {...shared} href={href} aria-current={chosen ? "true" : undefined}>
        {inside}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button
        {...shared}
        type="button"
        aria-pressed={Boolean(chosen)}
        onClick={onClick}
      >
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
